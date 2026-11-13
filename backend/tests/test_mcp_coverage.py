"""TT-030: every REST route has an MCP counterpart, or a reason why not."""

from app.main import app
from app.mcp_server import mcp

# (method, path) -> the MCP tool that does the same thing.
COVERED = {
    ("GET", "/api/boards"): "list_boards",
    ("PATCH", "/api/boards/{board_id}"): "update_board",
    ("DELETE", "/api/boards/{board_id}"): "delete_board",
    ("POST", "/api/boards/{board_id}/columns"): "add_column",
    ("PUT", "/api/boards/{board_id}/columns/order"): "reorder_columns",
    ("GET", "/api/boards/{board_id}/views"): "list_views",
    ("POST", "/api/boards/{board_id}/views"): "create_view",
    ("PATCH", "/api/columns/{column_id}"): "update_column",
    ("DELETE", "/api/columns/{column_id}"): "delete_column",
    ("DELETE", "/api/comments/{comment_id}"): "delete_comment",
    ("PATCH", "/api/fields/{field_id}"): "update_field",
    ("DELETE", "/api/fields/{field_id}"): "delete_field",
    ("GET", "/api/ideas"): "list_ideas",
    ("GET", "/api/ideas/counts"): "list_ideas",  # TT-058: the counts are the list's lengths
    ("GET", "/api/me/personal"): "get_board",  # get_board(project="personal") (TT-041)
    ("GET", "/api/me/tasks"): "list_my_tasks",
    ("GET", "/api/me/notifications"): "list_notifications",
    ("GET", "/api/me/home"): "get_home",
    ("POST", "/api/ideas"): "add_idea",
    ("GET", "/api/ideas/{idea_id}"): "get_idea",
    ("PATCH", "/api/ideas/{idea_id}"): "update_idea",
    ("DELETE", "/api/ideas/{idea_id}"): "delete_idea",
    ("POST", "/api/ideas/{idea_id}/promote"): "promote_idea",
    ("DELETE", "/api/links/{link_id}"): "unlink_tasks",
    ("PATCH", "/api/milestones/{milestone_id}"): "update_milestone",
    ("DELETE", "/api/milestones/{milestone_id}"): "delete_milestone",
    ("PATCH", "/api/note-groups/{group_id}"): "update_note_group",
    ("DELETE", "/api/note-groups/{group_id}"): "delete_note_group",
    ("PATCH", "/api/notes/{note_id}"): "update_note",
    ("DELETE", "/api/notes/{note_id}"): "delete_note",
    ("GET", "/api/notes/{note_id}/comments"): "list_note_comments",
    ("POST", "/api/notes/{note_id}/comments"): "add_note_comment",
    ("POST", "/api/notes/{note_id}/to-idea"): "note_to_idea",
    ("POST", "/api/notes/{note_id}/to-task"): "note_to_task",
    ("GET", "/api/projects"): "list_projects",
    ("POST", "/api/projects"): "create_project",
    ("PATCH", "/api/projects/{project_id}"): "update_project",
    ("GET", "/api/projects/{project_id}/activity"): "get_project_activity",
    # TT-067: the same rows as the project activity, for one board's rule changes.
    ("GET", "/api/boards/{board_id}/rules/changes"): "get_project_activity",
    ("POST", "/api/projects/{project_id}/boards"): "create_board",
    ("PUT", "/api/projects/{project_id}/boards/order"): "reorder_boards",
    ("GET", "/api/projects/{project_id}/fields"): "list_fields",
    ("POST", "/api/projects/{project_id}/fields"): "define_field",
    ("GET", "/api/projects/{project_id}/tags"): "list_tags",
    ("PUT", "/api/projects/{project_id}/tags/{name}"): "set_tag_color",
    ("DELETE", "/api/projects/{project_id}/tags/{name}"): "clear_tag_color",
    ("GET", "/api/projects/{project_id}/task-refs"): "search_tasks",
    ("GET", "/api/projects/{ref}"): "get_board",
    ("GET", "/api/projects/{ref}/analytics"): "get_kpis",
    ("GET", "/api/projects/{ref}/analytics/blockers"): "get_blockers",
    ("GET", "/api/projects/{ref}/analytics/export.csv"): "export_analytics_csv",
    ("GET", "/api/projects/{ref}/analytics/flow"): "get_flow",
    ("GET", "/api/projects/{ref}/analytics/forecast"): "get_forecast",
    ("GET", "/api/projects/{ref}/analytics/forecast/milestones"): "get_milestone_forecasts",
    ("GET", "/api/projects/{ref}/analytics/people"): "get_people",
    ("GET", "/api/projects/{ref}/analytics/tasks"): "get_kpi_tasks",
    ("GET", "/api/projects/{ref}/boards"): "list_boards",
    ("GET", "/api/projects/{ref}/boards/{board}"): "get_board",
    ("GET", "/api/projects/{ref}/canvas"): "get_canvas",
    ("GET", "/api/projects/{ref}/milestones"): "list_milestones",
    ("POST", "/api/projects/{ref}/milestones"): "create_milestone",
    ("POST", "/api/projects/{ref}/note-groups"): "create_note_group",
    ("POST", "/api/projects/{ref}/notes"): "add_note",
    ("GET", "/api/projects/{ref}/reports/runs"): "list_report_runs",
    ("GET", "/api/projects/{ref}/reports/runs/{run_id}"): "get_report_run",
    ("GET", "/api/projects/{ref}/reports/runs/{run_id}/files/{name}"): "get_report_file",
    ("GET", "/api/projects/{ref}/reports/schedules"): "list_report_schedules",
    ("POST", "/api/projects/{ref}/reports/schedules"): "create_report_schedule",
    ("PATCH", "/api/projects/{ref}/reports/schedules/{schedule_id}"): "update_report_schedule",
    ("DELETE", "/api/projects/{ref}/reports/schedules/{schedule_id}"): "delete_report_schedule",
    ("POST", "/api/projects/{ref}/reports/schedules/{schedule_id}/run"): "run_report_schedule",
    ("GET", "/api/projects/{ref}/roadmap"): "get_roadmap",
    ("GET", "/api/sessions"): "list_sessions",
    ("POST", "/api/sessions"): "start_session",
    ("GET", "/api/sessions/{ref}"): "get_session",
    ("POST", "/api/sessions/{ref}/end"): "end_session",
    ("POST", "/api/sessions/{ref}/notes"): "log_session_note",
    ("POST", "/api/sessions/{ref}/tasks"): "link_task_to_session",
    ("GET", "/api/tasks"): "search_tasks",
    ("POST", "/api/tasks"): "create_task",
    ("GET", "/api/tasks/{task_id}"): "get_task",
    ("PATCH", "/api/tasks/{task_id}"): "update_task",
    ("DELETE", "/api/tasks/{task_id}"): "delete_task",
    ("GET", "/api/tasks/{task_id}/activity"): "get_task_history",
    ("GET", "/api/tasks/{task_id}/comments"): "get_task",
    ("POST", "/api/tasks/{task_id}/comments"): "add_comment",
    ("GET", "/api/tasks/{task_id}/links"): "get_task",
    ("POST", "/api/tasks/{task_id}/links"): "link_tasks",
    ("POST", "/api/tasks/{task_id}/move"): "move_task",
    ("GET", "/api/tasks/{task_id}/parent"): "get_task",
    ("GET", "/api/tasks/{task_id}/sessions"): "list_task_sessions",
    ("GET", "/api/tasks/{task_id}/subtasks"): "get_task",
    ("PATCH", "/api/views/{view_id}"): "update_view",
    ("DELETE", "/api/views/{view_id}"): "delete_view",
}

SECURITY = "security and users stay out of MCP (TT-030)"
PREFERENCES = "users stay out of MCP (TT-030): a person's own display preference (TT-040)"
MEMBERS = "members and access count as security (TT-030 D2)"

# (method, path) -> why there is no MCP tool. Adding a route here is a reviewed decision.
EXCLUDED = {
    ("POST", "/api/auth/enrol/confirm"): SECURITY,
    ("POST", "/api/auth/enrol/start"): SECURITY,
    ("GET", "/api/auth/me"): SECURITY,
    ("POST", "/api/auth/password"): SECURITY,
    ("POST", "/api/auth/sign-in"): SECURITY,
    ("POST", "/api/auth/sign-out"): SECURITY,
    ("POST", "/api/auth/totp"): SECURITY,
    ("GET", "/api/security-events"): SECURITY,
    ("GET", "/api/tokens"): SECURITY,
    ("POST", "/api/tokens"): SECURITY,
    ("DELETE", "/api/tokens/{token_id}"): SECURITY,
    ("GET", "/api/users"): SECURITY,
    ("POST", "/api/users"): SECURITY,
    ("PATCH", "/api/users/{user_id}"): SECURITY,
    ("POST", "/api/users/{user_id}/mfa-reset"): SECURITY,
    ("POST", "/api/users/{user_id}/password-reset"): SECURITY,
    ("POST", "/api/users/{user_id}/remove"): SECURITY,
    ("GET", "/api/me/preferences"): PREFERENCES,
    ("PATCH", "/api/me/preferences"): PREFERENCES,
    ("GET", "/api/projects/access"): MEMBERS,
    ("GET", "/api/projects/{project_id}/member-candidates"): MEMBERS,
    ("GET", "/api/projects/{project_id}/members"): MEMBERS,
    ("POST", "/api/projects/{project_id}/members"): MEMBERS,
    ("PATCH", "/api/projects/{project_id}/members/{user_id}"): MEMBERS,
    ("DELETE", "/api/projects/{project_id}/members/{user_id}"): MEMBERS,
    ("PUT", "/api/boards/{board_id}/members/{user_id}"): MEMBERS,
    # The assignee picker's list: Claude assigns by username and the server checks (TT-041, D13).
    ("GET", "/api/boards/{board_id}/assignees"): MEMBERS,
    ("GET", "/api/ideas/{idea_id}/inventors"): MEMBERS,
    # TT-059: Claude writes @username and the server decides who is told (G1a).
    ("GET", "/api/tasks/{task_id}/mentionable"): MEMBERS,
    # TT-059 D5: list_notifications is read only; people mark them read in the app.
    ("POST", "/api/me/notifications/read"): "marking notifications read stays in the UI (D5)",
    # TT-071 D3 (REQ-TT-071-10): MCP reads images only; get_task and get_idea list their URLs.
    ("POST", "/api/tasks/{task_id}/images"): "uploading images stays in the UI (TT-071 D3)",
    ("POST", "/api/ideas/{idea_id}/images"): "uploading images stays in the UI (TT-071 D3)",
    ("GET", "/api/images/{image_id}"): "a binary file; get_task and get_idea give its URL",
    ("DELETE", "/api/boards/{board_id}/members/{user_id}"): MEMBERS,
    # TT-056 D4: Claude follows the rules like a person; get_board shows them.
    ("PUT", "/api/boards/{board_id}/rules"): "column rules are set by people in the UI only",
    ("GET", "/api/events"): "the SSE stream for the UI",
    ("POST", "/api/sessions/{ref}/activity"): "the Stop hook's keep-alive, no user meaning (D7)",
    ("DELETE", "/api/projects/{project_id}"): "project deletion stays in the UI (TT-030 D1)",
    # The palette's grouped search (TT-046 D9): MCP has search_tasks and list_ideas.
    ("GET", "/api/search"): "the ⌘K palette's search; MCP has search_tasks and list_ideas",
}


def api_routes() -> set[tuple[str, str]]:
    """Every /api route, read from the OpenAPI schema (FastAPI's public view of the routes)."""
    paths = app.openapi()["paths"]
    return {
        (method.upper(), path)
        for path, operations in paths.items()
        if path.startswith("/api")
        for method in operations
    }


async def test_every_route_has_a_tool_or_a_reason():
    """TEST-TT-030-57 verifies REQ-TT-030-57."""
    routes = api_routes()
    assert len(routes) > 100, "the route list looks empty"
    assert not COVERED.keys() & EXCLUDED.keys(), "a route is both covered and excluded"
    missing = sorted(routes - COVERED.keys() - EXCLUDED.keys())
    assert not missing, f"routes without an MCP tool or a reason: {missing}"
    stale = sorted((COVERED.keys() | EXCLUDED.keys()) - routes)
    assert not stale, f"entries for routes that no longer exist: {stale}"
    tools = {t.name for t in await mcp.list_tools()}
    unknown = sorted(set(COVERED.values()) - tools)
    assert not unknown, f"mapped tools that do not exist: {unknown}"
