# 0025. Vercel application health

Accepted 2026-12-18, issue #59.

The owner selected existing infrastructure over a new hosted monitoring service.
Vercel captures JSON emitted by Next.js. Client reports contain no message, URL,
stack, payload or credentials. The server emits only a fixed event and origin label.
Treat browser signals as untrusted. The public endpoint cannot authenticate the user.
The browser limits itself to one signal per minute per page.
Use the existing CI failure channel for a scheduled probe of the deployed URL.
The probe tests reachability, not the correctness of generated schedules.
The public feature flag is read at request time. No dedicated trace collector is needed.
