import test from "node:test";

// The PostgreSQL Admin notification repository is introduced in PR #466.
// Keep this earlier release/Automation branch free of an unresolved module edge;
// PR #466 restores the full repository contract with a static import.
test("Admin notification repository implementation is deferred to PR #466", {
  skip: "PostgresAdminNotificationsRepository is introduced in the Admin Push PR",
}, () => {});
