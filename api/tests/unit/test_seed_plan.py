from datetime import UTC, datetime, timedelta

import pytest

from helpdesk.core.security import Role
from helpdesk.features.auth.service import DEMO_EMPLOYEE_EMAIL, DEMO_SUPPORT_EMAIL
from helpdesk.features.tickets.models import Category, Priority
from helpdesk.seed import SEED_TICKETS, SEED_USERS, SEED_WINDOW_DAYS, build_ticket_plans
from helpdesk.seed.runner import _unprintable_password


def test_seed_catalog_defines_six_employees_three_support_agents_and_demo_accounts() -> None:
    employees = [user for user in SEED_USERS if user.role is Role.EMPLOYEE]
    support_agents = [user for user in SEED_USERS if user.role is Role.SUPPORT]
    emails = {user.email for user in SEED_USERS}

    assert len(employees) == 6
    assert len(support_agents) == 3
    assert len(emails) == len(SEED_USERS)
    assert DEMO_EMPLOYEE_EMAIL in emails
    assert DEMO_SUPPORT_EMAIL in emails
    assert len(SEED_TICKETS) == 60
    assert {ticket.category for ticket in SEED_TICKETS} == set(Category)
    assert {ticket.priority for ticket in SEED_TICKETS} == set(Priority)


def test_seed_plan_is_deterministic_for_the_same_reference_time() -> None:
    anchor = datetime(2026, 12, 20, 12, 0, 0, tzinfo=UTC)

    first = build_ticket_plans(anchor)
    second = build_ticket_plans(anchor)

    assert first == second
    assert len(first) == 60


def test_seed_plan_keeps_every_timestamp_within_the_last_three_weeks_in_utc() -> None:
    anchor = datetime(2026, 12, 20, 12, 0, 0, tzinfo=UTC)
    window_start = anchor - timedelta(days=SEED_WINDOW_DAYS)

    plans = build_ticket_plans(anchor)

    created_times = [plan.created_at for plan in plans]
    assert created_times == sorted(created_times)

    for plan in plans:
        assert plan.created_at.tzinfo is UTC
        assert window_start <= plan.created_at <= anchor

        previous_time = plan.created_at
        if plan.edit_step is not None:
            assert plan.edit_step.occurred_at.tzinfo is UTC
            assert previous_time < plan.edit_step.occurred_at <= anchor
            previous_time = plan.edit_step.occurred_at

        for step in plan.transitions:
            assert step.occurred_at.tzinfo is UTC
            assert previous_time < step.occurred_at <= anchor
            previous_time = step.occurred_at


def test_seed_plan_rejects_naive_reference_time() -> None:
    naive_time = datetime(2026, 12, 20, 12, 0, 0)

    with pytest.raises(ValueError, match="timezone-aware"):
        build_ticket_plans(naive_time)


def test_seed_unprintable_passwords_contain_only_non_printable_characters() -> None:
    first = _unprintable_password()
    second = _unprintable_password()

    assert len(first) == 32
    assert first != second
    assert all(not char.isprintable() for char in first)
