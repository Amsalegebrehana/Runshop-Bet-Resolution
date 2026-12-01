"""End-to-end API tests over the real source CSVs (read in place), with a temporary output dir."""

import pytest

from app.repository.output_store import RESOLUTIONS_FILE
from tests.conftest import make_client
from tests.helpers import PROJECT_ROOT

FULHAM = 5972107  # Match Odds Home, Correct score 2-4, FTS Home, Corners Under 0.5, Cards Over 1.5
BORO_QPR = 3642596  # cricket: Match Odds Home/Away, Runs inns1 Over 73.5, Runs inns2 Under 116.5
YORKSHIRE = 4436505  # cricket: Match Odds Away only
DERBY = 2718302  # racing: Win + Place
NANTES_EW = 7888437  # racing: Win + Each Way
NO_BETS = 3163925


def put(client, fixture_id, operator="Ann", **result):
    return client.put(
        f"/fixtures/{fixture_id}/result", json={"operator_name": operator, "result": result}
    )


def delete(client, fixture_id, operator="Ann"):
    return client.request(
        "DELETE", f"/fixtures/{fixture_id}/result", json={"operator_name": operator}
    )


def by_selection(detail):
    return {(s["market_id"], s["selection"]): s for s in detail["selections"]}


# ------------------------------------------------------------------ listing


def test_list_fixtures_grouping_fields_and_statuses(client):
    fixtures = client.get("/fixtures").json()
    assert len(fixtures) == 33
    times = [f["start_time"] for f in fixtures]
    assert times == sorted(times)
    counts = {s: sum(f["sport"] == s for f in fixtures) for s in ("football", "cricket", "horse_racing")}
    assert counts == {"football": 10, "cricket": 5, "horse_racing": 18}
    no_bets = sorted(f["fixture_id"] for f in fixtures if f["status"] == "no_bets")
    assert no_bets == [3163925, 5673402, 8585251]
    assert sum(f["bet_count"] for f in fixtures) == 800


def test_list_fixtures_filters(client):
    put(client, DERBY, kind="individual", position="WON")
    assert [f["fixture_id"] for f in client.get("/fixtures?status=resolved").json()] == [DERBY]
    assert {f["sport"] for f in client.get("/fixtures?sport=cricket").json()} == {"cricket"}
    names = [f["display_name"] for f in client.get("/fixtures?q=boca").json()]
    assert names == ["Boca Juniors v River Plate"]
    assert client.get("/fixtures?status=bogus").status_code == 422


def test_fixture_detail_shape(client):
    detail = client.get(f"/fixtures/{FULHAM}").json()
    assert detail["required_inputs"] == ["score", "first_to_score", "total_cards", "total_corners"]
    assert detail["current_result"] is None
    assert detail["summary"]["status"] == "pending"
    sel = by_selection(detail)[(14, "Over")]
    assert sel["input_field"] == "total_cards"
    assert sel["value"] == "1.5"
    assert isinstance(sel["bottom_price"], str)
    assert all(b["status"] == "PENDING" and b["pnl_pence"] is None for b in detail["bets"])
    assert client.get("/fixtures/1").status_code == 404


def test_prices_are_json_strings(client):
    bet = client.get("/bets").json()[0]
    assert bet["price"] == "1.98"
    assert bet["stake_pence"] == 44800
    assert bet["trader_name"] == "Frank"


# ------------------------------------------------------------------ resolve


def test_full_resolve_settles_every_market(client):
    r = put(
        client, FULHAM,
        kind="participant", home_score=2, away_score=1,
        first_to_score="HOME", total_cards=3, total_corners=7,
    )
    assert r.status_code == 200
    detail = r.json()
    assert detail["summary"]["status"] == "resolved"
    assert detail["current_result"]["operator_name"] == "Ann"
    sels = by_selection(detail)
    expected = {
        (11, "Home"): "won", (12, "Correct score"): "lost", (16, "Home"): "won",
        (15, "Under"): "lost", (14, "Over"): "won",
    }
    for key, outcome in expected.items():
        assert sels[key][f"{outcome}_count"] == sels[key]["bet_count"] > 0, key
        assert sels[key]["pending_count"] == 0
    for bet in detail["bets"]:
        price = float(bet["price"])
        stake = bet["stake_pence"]
        expected_pnl = round(stake * (price - 1)) if bet["status"] == "WON" else -stake
        assert abs(bet["pnl_pence"] - expected_pnl) <= 1


def test_partial_resolve_then_null_field_returns_market_to_pending(client):
    first = put(client, BORO_QPR, kind="participant", home_score=180, away_score=170, runs_20_inns1=90)
    assert first.json()["summary"]["status"] == "partial"
    sels = by_selection(first.json())
    assert sels[(11, "Home")]["won_count"] == sels[(11, "Home")]["bet_count"]
    assert sels[(11, "Away")]["lost_count"] == sels[(11, "Away")]["bet_count"]
    assert sels[(25, "Over")]["won_count"] == sels[(25, "Over")]["bet_count"]
    assert sels[(29, "Under")]["pending_count"] == sels[(29, "Under")]["bet_count"]

    second = put(
        client, BORO_QPR, operator="Bo",
        kind="participant", home_score=180, away_score=170, runs_20_inns1=None,
    )
    sels = by_selection(second.json())
    assert sels[(25, "Over")]["pending_count"] == sels[(25, "Over")]["bet_count"]
    assert sels[(11, "Home")]["pending_count"] == 0

    history = client.get(f"/fixtures/{BORO_QPR}/history").json()
    assert [h["action"] for h in history] == ["RESOLVE", "UPDATE"]
    assert history[0]["old_inputs"] is None
    assert history[1]["old_inputs"]["runs_20_inns1"] == 90
    assert history[1]["new_inputs"]["runs_20_inns1"] is None
    assert history[1]["operator_name"] == "Bo"


def test_identical_resubmit_writes_no_history(client):
    payload = dict(kind="participant", home_score=1, away_score=1)
    put(client, YORKSHIRE, **payload)
    put(client, YORKSHIRE, **payload)
    assert len(client.get(f"/fixtures/{YORKSHIRE}/history").json()) == 1


def test_cricket_draw_loses_away_bets(client):
    detail = put(client, YORKSHIRE, kind="participant", home_score=250, away_score=250).json()
    assert {b["status"] for b in detail["bets"]} == {"LOST"}


@pytest.mark.parametrize(
    ("fixture_id", "position", "expected"),
    [
        (DERBY, "PLACED", {"Win": "LOST", "Place": "WON"}),
        (DERBY, "UNPLACED", {"Win": "LOST", "Place": "LOST"}),
        (NANTES_EW, "PLACED", {"Win": "LOST", "Each Way": "LOST"}),
        (NANTES_EW, "WON", {"Win": "WON", "Each Way": "WON"}),
    ],
)
def test_racing_positions(client, fixture_id, position, expected):
    detail = put(client, fixture_id, kind="individual", position=position).json()
    assert {b["selection"]: b["status"] for b in detail["bets"]} == expected


def test_clear_returns_bets_to_pending_and_is_logged(client):
    put(client, DERBY, kind="individual", position="WON")
    r = delete(client, DERBY, operator="Cy")
    assert r.status_code == 200
    assert r.json()["current_result"] is None
    assert {b["status"] for b in r.json()["bets"]} == {"PENDING"}
    history = client.get(f"/fixtures/{DERBY}/history").json()
    assert [h["action"] for h in history] == ["RESOLVE", "CLEAR"]
    assert history[1]["new_inputs"] is None and history[1]["operator_name"] == "Cy"
    assert delete(client, DERBY).status_code == 404


# ------------------------------------------------------------------ validation


@pytest.mark.parametrize(
    ("fixture_id", "body", "detail"),
    [
        (DERBY, {"operator_name": "Ann", "result": {"kind": "participant", "total_cards": 1}}, "got a participant"),
        (FULHAM, {"operator_name": "Ann", "result": {"kind": "individual", "position": "WON"}}, "got a individual"),
        (YORKSHIRE, {"operator_name": "Ann", "result": {"kind": "participant", "total_corners": 3}}, "does not take"),
        (
            FULHAM,
            {"operator_name": "Ann", "result": {"kind": "participant", "home_score": 1, "away_score": 0, "first_to_score": "NONE"}},
            "requires a 0-0",
        ),
        (
            FULHAM,
            {"operator_name": "Ann", "result": {"kind": "participant", "home_score": 0, "away_score": 0, "first_to_score": "AWAY"}},
            "requires first_to_score NONE",
        ),
    ],
)
def test_result_that_does_not_fit_fixture_is_422(client, fixture_id, body, detail):
    r = client.put(f"/fixtures/{fixture_id}/result", json=body)
    assert r.status_code == 422
    assert detail in r.json()["detail"]
    assert client.get(f"/fixtures/{fixture_id}").json()["current_result"] is None


@pytest.mark.parametrize(
    "body",
    [
        {"operator_name": "Ann", "result": {"kind": "participant", "home_score": -1, "away_score": 0}},
        {"operator_name": "Ann", "result": {"kind": "participant", "home_score": 1}},
        {"operator_name": "Ann", "result": {"kind": "participant", "home_score": "two", "away_score": 0}},
        {"operator_name": "Ann", "result": {"kind": "participant"}},
        {"operator_name": "Ann", "result": {"kind": "individual", "position": "FIRST"}},
        {"operator_name": "   ", "result": {"kind": "individual", "position": "WON"}},
        {"result": {"kind": "individual", "position": "WON"}},
        {"operator_name": "Ann", "result": {"kind": "individual", "position": "WON"}, "extra": 1},
    ],
)
def test_malformed_payload_is_422(client, body):
    assert client.put(f"/fixtures/{DERBY}/result", json=body).status_code == 422


def test_unknown_fixture_is_404(client):
    assert put(client, 1, kind="individual", position="WON").status_code == 404
    assert delete(client, 1).status_code == 404
    assert client.get("/fixtures/1/history").status_code == 404
    assert delete(client, DERBY, operator="").status_code == 422


def test_line_tie_is_422(small_client):
    r = small_client.put(
        "/fixtures/200/result",
        json={"operator_name": "Ann", "result": {"kind": "participant", "total_cards": 3}},
    )
    assert r.status_code == 422
    assert "equals line" in r.json()["detail"]


# ------------------------------------------------------------------ bets / traders / meta


def test_bet_filters(client):
    traders = client.get("/traders").json()
    assert [t["name"] for t in traders][:2] == ["Alice", "Bob"]
    frank = next(t["trader_id"] for t in traders if t["name"] == "Frank")
    rows = client.get(f"/bets?trader_id={frank}&market_id=15").json()
    assert rows and all(r["trader_name"] == "Frank" and r["market_id"] == 15 for r in rows)
    put(client, DERBY, kind="individual", position="WON")
    won = client.get(f"/bets?fixture_id={DERBY}&status=WON").json()
    assert won and {r["selection"] for r in won} == {"Win", "Place"}
    assert len(client.get("/bets?status=PENDING").json()) == 800 - len(
        client.get(f"/bets?fixture_id={DERBY}").json()
    )


def test_trader_pnl_totals_equal_sum_of_bet_pnl(client):
    put(client, FULHAM, kind="participant", home_score=0, away_score=0, first_to_score="NONE", total_cards=0, total_corners=0)
    put(client, DERBY, kind="individual", position="PLACED")
    bets = client.get("/bets").json()
    for trader in client.get("/traders/pnl").json():
        mine = [b for b in bets if b["trader_id"] == trader["trader_id"]]
        settled = [b for b in mine if b["status"] != "PENDING"]
        assert trader["total_pnl_pence"] == sum(b["pnl_pence"] for b in settled)
        assert trader["settled_count"] == len(settled)
        assert trader["pending_count"] == len(mine) - len(settled)
        series = trader["series"]
        assert [p["bet_time"] for p in series] == sorted(p["bet_time"] for p in series)
        if series:
            assert series[-1]["cumulative_pnl_pence"] == trader["total_pnl_pence"]
    one = client.get("/traders/pnl").json()[0]
    assert client.get(f"/traders/{one['trader_id']}/pnl").json() == one
    assert client.get("/traders/nope/pnl").status_code == 404


def test_markets_and_load_report(client):
    markets = client.get("/markets").json()
    assert len(markets) == 17 and markets[0] == {"market_id": 1, "name": "Win"}
    report = client.get("/meta/load-report").json()
    assert report["skipped"] == [] and report["loaded"]["bets_placed"] == 800


def test_cors_allows_vite_dev_origin(client):
    r = client.get("/fixtures", headers={"Origin": "http://localhost:5173"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_restart_restores_and_rebuilds_settlements(client, output_dir):
    put(client, DERBY, kind="individual", position="WON")
    before = client.get(f"/bets?fixture_id={DERBY}").json()
    (output_dir / RESOLUTIONS_FILE).unlink()
    with make_client(PROJECT_ROOT, output_dir) as restarted:
        assert restarted.get(f"/bets?fixture_id={DERBY}").json() == before
        assert len(restarted.get(f"/fixtures/{DERBY}/history").json()) == 1
    assert (output_dir / RESOLUTIONS_FILE).exists()


def test_module_level_app_is_importable():
    from app.main import app

    assert app.title == "Runshop Bet Resolution"
