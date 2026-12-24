from datetime import timedelta

from tests.fakes import NOW
from worker.engine.quarantine import CONFIRMED, QUARANTINED, RESOLVED, RESOLVED_LATE, QuarantineStore


def store():
    return QuarantineStore(":memory:", "p")


def test_two_strikes_then_confirm_after_grace():
    s = store()
    assert s.observe_divergent("A", {}, NOW, 1200) == QUARANTINED
    assert s.observe_divergent("A", {}, NOW + timedelta(minutes=5), 1200) == QUARANTINED
    assert s.observe_divergent("A", {}, NOW + timedelta(minutes=25), 1200) == CONFIRMED
    assert s.get("A")["strike_count"] == 3


def test_hold_blocks_promotion():
    s = store()
    s.observe_divergent("A", {}, NOW, 0, hold=True, fast_fail=True)
    assert s.observe_divergent("A", {}, NOW + timedelta(hours=1), 0, hold=True) == QUARANTINED


def test_fast_fail_confirms_on_first_sight():
    assert store().observe_divergent("A", {}, NOW, 300, fast_fail=True) == CONFIRMED


def test_auto_heal_distinguishes_late_arrival_from_real_fix():
    s = store()
    s.observe_divergent("A", {}, NOW, 1200)
    s.observe_divergent("B", {}, NOW, 0, fast_fail=True)
    assert s.observe_matched("A", NOW) == RESOLVED_LATE
    assert s.observe_matched("B", NOW) == RESOLVED
    assert s.observe_matched("A", NOW) is None
    assert len(s.unreported_resolutions()) == 2


def test_recurrence_starts_a_new_episode():
    s = store()
    s.observe_divergent("A", {}, NOW, 1200)
    first = s.get("A")["episode_id"]
    s.observe_matched("A", NOW)
    s.observe_divergent("A", {}, NOW, 1200)
    assert s.get("A")["episode_id"] != first
    assert s.get("A")["strike_count"] == 1
