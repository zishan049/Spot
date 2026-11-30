# Spot Desktop — Non-Negotiable Rules

## Product
1. Spot is independent.
2. Spot is local-first and offline-capable.
3. Spot is a local music player, not a streaming service.
4. No required account, subscription, ads or social feed.
5. Use Song Space, PlayCards, Smart Sort, Spot Music and Spot Studio consistently.

## Data and files
6. User's audio files are the source of truth.
7. Database stores index/metadata and user-created relationships.
8. Do not silently move, overwrite or delete files.
9. Preview Smart Sort source and destination.
10. Verify destination before source deletion in a Move.
11. Never auto-delete probable duplicates.
12. Keep an operation journal and recovery path.
13. Missing metadata must not be fabricated.
14. Deleting a PlayCard never deletes its tracks.
15. Removing a track from library must clearly distinguish index removal from disk deletion.

## Architecture
16. UI does not directly access/mutate the filesystem.
17. UI does not parse metadata or own playback internals.
18. Search uses indexed local data.
19. Playback must not depend on a visible screen.
20. Long-running work must not block UI.
21. OS-specific behavior belongs behind adapters.
22. Do not assume Android APIs for desktop.

## Design
23. Follow the supplied Spot desktop visual reference.
24. Spot Music: dark, immersive, minimal, green accent.
25. Spot Studio: light, editorial, structured.
26. Themes share functionality and data.
27. Prefer familiar Spotify-inspired desktop UX.
28. Use sidebar navigation and persistent playback bar.
29. Do not carry over Android transparent bottom navigation into desktop.
30. Keep UI artwork-first, clear and restrained.
31. AudioFormatBadge is a reusable pill component.
32. Format is not quality; technical metadata must be verified.

## Engineering
33. Inspect repository before modifying.
34. Do not assume uninspected reference repositories.
35. Do not introduce online services without approval.
36. Add tests for domain behavior and file safety.
37. Keep builds runnable after each slice.
38. Document unresolved decisions rather than inventing certainty.
39. Do not claim untested features are implemented.
40. Update docs when product or architecture decisions change.
