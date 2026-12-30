# Changelog

## Unreleased

- Registration saves the account and its initial refresh token atomically. Duplicate email submissions return HTTP 409, including concurrent submissions.
- Invalid credentials and invalid or revoked refresh tokens return HTTP 401. Authentication for deactivated accounts returns HTTP 403 after credentials have been verified.
- Refresh preserves the user's current roles. Concurrent refresh requests can rotate a token at most once.
- Registration validates the BCrypt password limit in UTF-8 bytes.
- Updated AutoMapper to 16.3.0 to address two upstream security advisories.
- Login and registration return HTTP 429 when the shared per-source-IP limit is exhausted.
- Moved the application, EF Core provider and container images to the supported .NET 10 release line.
