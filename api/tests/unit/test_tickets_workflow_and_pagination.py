from datetime import UTC, datetime

import pytest
from pydantic import ValidationError

from helpdesk.features.tickets import workflow
from helpdesk.features.tickets.errors import InvalidTransitionError, VersionConflictError
from helpdesk.features.tickets.models import (
    PRIORITY_RANKS,
    Category,
    Priority,
    Ticket,
    TicketEventType,
    TicketStatus,
)
from helpdesk.features.tickets.repository import page_offset
from helpdesk.features.tickets.schemas import (
    PersonRef,
    TicketDetail,
    TicketEventView,
    TicketListQuery,
)

ALLOWED_TRANSITIONS = {
    (TicketStatus.OPEN, TicketStatus.IN_PROGRESS),
    (TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED),
    (TicketStatus.RESOLVED, TicketStatus.CLOSED),
    (TicketStatus.RESOLVED, TicketStatus.IN_PROGRESS),
}

ALL_STATUS_PAIRS = [
    (from_status, to_status) for from_status in TicketStatus for to_status in TicketStatus
]


@pytest.mark.parametrize(("from_status", "to_status"), ALL_STATUS_PAIRS)
def test_workflow_allows_only_documented_status_pairs(
    from_status: TicketStatus,
    to_status: TicketStatus,
) -> None:
    if (from_status, to_status) in ALLOWED_TRANSITIONS:
        result = workflow.move(from_status, to_status)

        assert result.from_status is from_status
        assert result.to_status is to_status
        assert result.claims is (
            from_status is TicketStatus.OPEN and to_status is TicketStatus.IN_PROGRESS
        )
        return

    with pytest.raises(InvalidTransitionError) as error_info:
        workflow.move(from_status, to_status)

    assert error_info.value.status == 409
    assert error_info.value.problem == "/problems/invalid-transition"
    assert error_info.value.from_status == from_status
    assert error_info.value.to_status == to_status


def test_claim_sets_assignee_and_other_moves_preserve_existing_assignee() -> None:
    open_ticket = Ticket(
        id=1,
        title="VPN drops",
        description="Disconnects every ten minutes.",
        category=Category.IT,
        priority=Priority.HIGH,
        status=TicketStatus.OPEN,
        reporter_id=10,
        assignee_id=None,
    )
    assigned_ticket = Ticket(
        id=2,
        title="VPN drops",
        description="Disconnects every ten minutes.",
        category=Category.IT,
        priority=Priority.HIGH,
        status=TicketStatus.RESOLVED,
        reporter_id=10,
        assignee_id=20,
    )

    claim = workflow.move(TicketStatus.OPEN, TicketStatus.IN_PROGRESS)
    resolve = workflow.move(TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED)
    reopen = workflow.move(TicketStatus.RESOLVED, TicketStatus.IN_PROGRESS)
    close = workflow.move(TicketStatus.RESOLVED, TicketStatus.CLOSED)

    assert claim.assignee_after(open_ticket, actor_id=20) == 20
    assert resolve.assignee_after(assigned_ticket, actor_id=99) == 20
    assert reopen.assignee_after(assigned_ticket, actor_id=99) == 20
    assert close.assignee_after(assigned_ticket, actor_id=99) == 20


def test_ticket_list_query_enforces_page_and_page_size_bounds() -> None:
    defaults = TicketListQuery()

    assert defaults.page == 1
    assert defaults.page_size == 25
    assert defaults.search is None
    assert page_offset(1, 25) == 0
    assert page_offset(3, 10) == 20

    with pytest.raises(ValidationError):
        TicketListQuery(page=0)

    with pytest.raises(ValidationError):
        TicketListQuery(page_size=0)

    with pytest.raises(ValidationError):
        TicketListQuery(page_size=101)


def test_ticket_list_query_trims_caps_and_normalizes_empty_search() -> None:
    assert TicketListQuery(search="  VPN drops  ").search == "VPN drops"
    assert TicketListQuery(search="").search is None
    assert TicketListQuery(search="   ").search is None
    assert TicketListQuery(search="a" * 100).search == "a" * 100

    with pytest.raises(ValidationError):
        TicketListQuery(search="a" * 101)


def test_priority_ranks_order_by_urgency_not_alphabetically() -> None:
    ordered = sorted(Priority, key=lambda priority: PRIORITY_RANKS[priority], reverse=True)

    assert ordered == [Priority.URGENT, Priority.HIGH, Priority.MEDIUM, Priority.LOW]


def test_version_conflict_names_latest_history_actor_or_falls_back_to_reporter() -> None:
    now = datetime(2026, 12, 20, 12, 0, 0, tzinfo=UTC)
    reporter = PersonRef(id=1, name="Jordan Lee")
    agent = PersonRef(id=2, name="Morgan Silva")

    with_history = TicketDetail(
        id=10,
        title="VPN drops",
        description="Disconnects repeatedly.",
        category=Category.IT,
        priority=Priority.HIGH,
        status=TicketStatus.IN_PROGRESS,
        reporter=reporter,
        assignee=agent,
        version=2,
        created_at=now,
        updated_at=now,
        history=[
            TicketEventView(
                id=1,
                type=TicketEventType.STATUS_CHANGED,
                from_status=TicketStatus.OPEN,
                to_status=TicketStatus.IN_PROGRESS,
                actor=agent,
                occurred_at=now,
            )
        ],
    )
    without_history = with_history.model_copy(update={"history": []})

    conflict_with_history = VersionConflictError(with_history)
    conflict_without_history = VersionConflictError(without_history)

    assert conflict_with_history.changed_by == agent
    assert conflict_with_history.extensions()["changed_by"] == {"id": 2, "name": "Morgan Silva"}
    assert conflict_without_history.changed_by == reporter
