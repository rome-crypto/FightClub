# Security

Run the development Compose stack on loopback. Use TLS for authenticated traffic. Supply a unique JWT signing secret of at least 32 bytes and keep administrator and database credentials outside source control. Use synthetic data for demonstrations.

Registration and login share a per-source-IP limit of 12 requests per minute in each API instance. Behind a reverse proxy the limit uses the directly connected peer address. Configure a trusted edge limit for client-level enforcement.

The management API requires JWT authentication for sports records and checks Admin or Manager roles on the corresponding write routes. Organization-level data isolation, privileged MFA, account recovery and access-token revocation are release gates. After logout an already issued access token is valid until it expires. Use the separate guest deployment for public demonstrations.

Report a suspected vulnerability privately to a repository maintainer. Include the affected commit or release, the component and the observed behavior. Keep credentials and personal information out of public issues.
