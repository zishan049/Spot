# Spot Desktop — Authentication and Authorization

## 1. Authentication model

**Spot does not require user authentication.**

There is:
- No account registration.
- No password.
- No email verification.
- No OAuth.
- No cloud identity.
- No remote user profile.
- No required sign-in.

Spot is a local desktop application. The operating-system user account provides the primary user boundary.

## 2. Local profile is not authentication

If the desktop UI retains a display name or profile image:
- It is a local personalization feature.
- It does not prove identity.
- It does not create an account.
- It is stored locally.
- It can be skipped or changed.

Never label this feature Sign In, Login or Account Authentication.

## 3. Authorization model

Authorization means checking whether Spot is allowed to perform an operation on a local resource.

Examples:
- Read an imported audio file.
- Enumerate a selected folder.
- Write into Song Space.
- Move/copy a file.
- Delete a file only after explicit user confirmation.
- Export or import a backup.

Use OS-level permissions and native file selection APIs. Do not request broad elevated/admin privileges when a user-selected folder permission is sufficient.

## 4. Permission tiers

| Capability | Required access |
|---|---|
| Browse indexed library | App database access |
| Read selected audio | Read access to selected files/folders |
| Scan Song Space | Read access to selected root and descendants |
| Copy into Song Space | Write access to destination |
| Move into Song Space | Read source + write destination + delete source only after verified copy |
| Change metadata tags in files | Not part of baseline; requires explicit feature and confirmation |
| Delete source file | Explicit user action and confirmation |

## 5. Access denial

When access is denied:
- Do not retry endlessly.
- Explain which operation needs access.
- Offer native picker/reselection.
- Preserve library metadata and PlayCards.
- Mark affected files unavailable until access returns.

## 6. Multi-user devices

Spot should respect OS per-user app-data boundaries. Do not intentionally share private settings/database across OS users unless a future shared-library feature is explicitly designed.

## 7. Future online features

Any future online integration must be optional and separately specified. It must not silently introduce account requirements into the local player.
