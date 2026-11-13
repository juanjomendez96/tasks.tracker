# Requirements: TT-075

### REQ-TT-075-01: Every service module imports alone
- **Statement:** The system shall let each module of `app.services` be imported first, in a fresh interpreter, without an import error.
- **Acceptance:** a subprocess per module exits 0.

### REQ-TT-075-02: Username normalisation is unchanged
- **Statement:** The system shall keep normalising a username by stripping spaces and lower-casing it, for sign-in and for account creation.
- **Acceptance:** the existing account and auth tests pass unchanged.
