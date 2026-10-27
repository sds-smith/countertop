# Feature Specification: Library View and Browse

**Feature Branch**: `003-library-view-and-browse`  
**Created**: 2026-10-27  
**Status**: Draft  
**Input**: User description: "Spotify browse/search views for the kiosk touch UI, limited to the views-first Phase 3B slice captured in the Phase 2 discovery snapshot."

## Clarifications

### Session 2026-10-27

- Q: When a browse or search Play action succeeds, which screen should be shown? → A: Navigate to Now Playing after successful playback request.
- Q: When a browse or search collection is unavailable, how should the listener retry? → A: Show Retry for only the affected collection.
- Q: What accessibility baseline should the new interactive controls meet? → A: 48×48 targets, accessible names, visible focus, and WCAG AA contrast.
- Q: After a track is queued successfully, what should happen? → A: Stay on Search and show a temporary accessible confirmation.
- Q: What should happen when Search is submitted with an empty or whitespace-only phrase? → A: Do not request; prompt for a search phrase.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse Home and Return to Playback (Priority: P1)

As a listener at the countertop device, I can move between the default Now Playing screen and Home, where I can see recently played music and available playlists, so I can quickly resume or choose something familiar without interrupting the playback experience.

**Why this priority**: Home browsing and dependable return to Now Playing are the smallest useful browsing experience and must not weaken existing playback control.

**Independent Test**: A tester can open Home from the default screen, observe recently played items and playlists in their applicable states, select an item to begin playing it, and return to functional Now Playing controls.

**Acceptance Scenarios**:

1. **Given** the device is showing Now Playing, **When** the listener selects Home, **Then** Home shows recently played items and playlists when each is available.
2. **Given** a Home collection is still being obtained, empty, or unavailable, **When** the listener opens Home, **Then** that collection shows a concise loading, empty, or unavailable state rather than stale, blank, or technical error content.
3. **Given** a browse item is displayed, **When** the listener selects it and the playback request succeeds, **Then** the device returns to Now Playing with the interface usable.
4. **Given** the listener has browsed another screen, **When** they select Now Playing, **Then** the current playback state and permitted transport controls remain available.

---

### User Story 2 - Browse a Music Library (Priority: P2)

As a listener, I can open Library and switch between my playlists and albums, so I can choose music from either collection without needing a separate application or a track-list drill-down.

**Why this priority**: Library browsing supplies the durable catalogue entry point after the immediate Home experience is working.

**Independent Test**: A tester can open Library, select each collection type, verify each collection's loading, populated, empty, and unavailable states, and start a displayed album or playlist.

**Acceptance Scenarios**:

1. **Given** the listener opens Library, **When** they choose Playlists or Albums, **Then** the selected collection is visibly active and shows its corresponding content or defined state.
2. **Given** an album or playlist is displayed, **When** the listener selects it, **Then** playback is requested for that album or playlist without opening a track-list screen.
3. **Given** artwork is absent, **When** an item is displayed, **Then** the item uses a consistent no-artwork presentation and remains selectable.

---

### User Story 3 - Search and Queue Music (Priority: P3)

As a listener with a physical keyboard, I can enter a search phrase and explicitly submit it to see tracks, albums, and playlists grouped by type, so I can play a result or add a matching track to the queue.

**Why this priority**: Search expands choice beyond saved collections while remaining a deliberate, bounded action suitable for the appliance.

**Independent Test**: A tester can submit a phrase, verify grouped results and all defined states, start a track, album, or playlist, and queue a track.

**Acceptance Scenarios**:

1. **Given** Search is open, **When** the listener enters a phrase and submits it, **Then** matching tracks, albums, and playlists are shown in distinct groups when available.
2. **Given** the listener changes text without submitting it, **When** they pause typing, **Then** no new search is started.
3. **Given** Search contains an empty or whitespace-only phrase, **When** the listener submits it, **Then** no search request is sent and the interface prompts for a search phrase.
4. **Given** a track result is displayed, **When** the listener chooses Play or Queue, **Then** the selected action is requested for that track; a successful Queue action keeps Search visible and presents a temporary accessible confirmation.
5. **Given** a search has no matches or is unavailable, **When** it completes, **Then** Search clearly distinguishes no matches from an unavailable service and offers an explicit Retry action for the failed search.

### Edge Cases

- A browse or search collection may be unavailable while playback status and navigation remain usable; the affected collection shows a concise error and an explicit Retry action scoped to that collection, without timed background retries or exposure of provider error details or credentials.
- A collection may contain no items; it shows an explicit empty state rather than being indistinguishable from loading or unavailable.
- An item may have no approved artwork; it shows the standard no-artwork treatment and does not load an image from an external origin.
- Playback permissions may change while any browse screen is open; Now Playing continues to reflect the current permitted controls after navigation.
- Playlists and albums are playable selections only in this feature; selecting either must not imply or expose a track-list drill-down.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST present persistent navigation to Now Playing, Home, Library, and Search, with Now Playing selected by default.
- **FR-002**: The system MUST preserve current playback status, connection status, idle behavior, and permission-aware transport controls while the listener uses any browse screen.
- **FR-003**: Home MUST present recently played items and playlists, with independent loading, populated, empty, and unavailable states for each collection.
- **FR-004**: Library MUST let listeners choose Playlists or Albums and MUST present loading, populated, empty, and unavailable states for the selected collection.
- **FR-005**: Search MUST accept a physical-keyboard text phrase and obtain results only after an explicit listener submission; it MUST trim the submitted phrase, send no request for an empty result, and prompt the listener to enter a phrase. Valid searches MUST group available track, album, and playlist results by type.
- **FR-006**: The system MUST let a listener start playback from any displayed track, album, or playlist and MUST navigate to Now Playing after a successful playback request; displayed tracks MUST additionally provide a distinct Queue action that, on success, keeps Search visible and presents a temporary accessible confirmation.
- **FR-007**: For every unavailable browse or search request, the system MUST show concise user-facing unavailable copy and an explicit Retry action scoped to the affected collection; it MUST NOT retry on a timer. Failed play or queue operations MUST show concise try-again copy. No failure state MUST reveal upstream error bodies, credentials, or other sensitive details.
- **FR-008**: Browse item artwork MUST be represented by an approved local asset reference or be absent; the system MUST not provide or request an external artwork address directly.
- **FR-009**: Items without artwork MUST use a consistent fallback appearance and remain fully usable.
- **FR-010**: The feature MUST remain bounded to browsing and direct playback: it MUST NOT add an on-screen keyboard, playlist/album track-list drill-down, or new music-source behavior.
- **FR-011**: The feature MUST maintain the established browse, search, play, and queue interaction contracts so existing clients retain their current behavior.
- **FR-012**: Every new interactive control MUST have an accessible name, visible keyboard focus, a target of at least 48 by 48 CSS pixels, and WCAG AA color contrast.

### Key Entities *(include if feature involves data)*

- **Browse item**: A selectable music item with an identity, display metadata, optional approved artwork, and a playable music reference; it can represent a track, album, or playlist.
- **Browse collection**: A named, bounded set of browse items, such as recently played music, playlists, albums, or a search-result group, together with its current display state.
- **Search submission**: A listener-confirmed phrase and its grouped matching browse collections.
- **Playback action**: A listener request to start an item's music or append a track to the current queue.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A listener can navigate from Now Playing to Home, Library, or Search and back to Now Playing in at most two screen selections per destination.
- **SC-002**: In automated acceptance coverage, 100% of populated, loading, empty, and unavailable collection states are visibly distinguishable for Home, Library, and Search.
- **SC-003**: In automated acceptance coverage, 100% of displayed tracks, albums, and playlists can initiate their defined playback action, and 100% of displayed tracks expose the defined queue action.
- **SC-004**: At the appliance's 800 by 480 touch display size, all four primary destinations and the active collection controls remain usable without horizontal page scrolling.
- **SC-005**: In automated acceptance coverage, no browse item with missing or unapproved artwork causes an external image request.
- **SC-006**: Automated checks confirm that 100% of new interactive controls have accessible names, visible keyboard focus, targets of at least 48 by 48 CSS pixels, and WCAG AA color contrast.

## Assumptions

- The existing music-provider browse, search, play, and queue capabilities continue to provide the currently established bounded result sets and item metadata; this feature does not change their contract shape.
- Listeners use a physical keyboard for text entry in this release; a kiosk on-screen keyboard is deferred to a later feature.
- Playlists and albums are direct playback choices only; their constituent tracks are not browsable in this release.
- The device's existing connection and playback-status mechanisms remain the source of truth while browse content is unavailable.
- The established local artwork safety boundary is reused; only approved provider artwork can be made available to the interface.
