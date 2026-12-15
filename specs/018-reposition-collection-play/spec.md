# Spec: Move the collection Play button within album and playlist detail headers

**Branch**: `018-reposition-collection-play`

## Intent

Feature: Move the collection Play button within album and playlist detail headers.
Goal and user value: Make the primary collection action easier to find by grouping it with the collection title rather than placing it separately in the header.
Users and situations: Listeners viewing Spotify or Local album/playlist details on the 800x480 kiosk or responsive mobile layouts.
In scope: Spotify and Local album/playlist detail headers. Kiosk and landscape mobile retain artwork on the left with title and Play vertically stacked to its right. Narrow portrait mobile arranges artwork, title, and Play horizontally as art -> title -> Play. CSS/markup layout and focused automated view coverage.
Non-scope: Collection grid cards; playback behavior, labels, disabled/pending states, and inline playback-error behavior; APIs, backend/source code, audio devices, volume, MPD, or systemd configuration.
Constraints: Preserve Play <collection> accessibility labels and all existing interaction behavior. Maintain views/hooks/helpers module boundaries. Production assets remain within the existing release budget and are verified from the generated build. No expected material bundle-size impact.
Success criteria: In Spotify and Local album/playlist details, Play is below title and right of artwork on kiosk/landscape screens. In narrow portrait layouts, art, title, and Play appear left-to-right. Existing collection-play behavior and relevant frontend/release checks pass.
Host-affecting actions: none
Related specs: 017 preserves collection Play behavior; 004 preserves contextual album/playlist playback; 008 preserves Local contextual playback.
Unknowns: none

## User scenarios

### US1 - Find Play alongside a Spotify collection title

A listener viewing a Spotify album or playlist detail can find the collection Play action grouped with its title, without changing how the action works.

**Acceptance scenarios**

1. **Given** a listener opens a Spotify album or playlist detail on a kiosk or landscape mobile viewport, **when** the header is displayed, **then** the artwork is on the left and the title is above the Play action to its right.
2. **Given** a listener opens a Spotify album or playlist detail on a narrow portrait viewport, **when** the header is displayed, **then** the artwork, title, and Play action appear from left to right.
3. **Given** a Spotify collection detail header, **when** the listener activates Play, **then** the existing contextual collection-play behavior, pending or disabled state, and inline playback-error behavior remain unchanged.

### US2 - Find Play alongside a Local collection title

A listener viewing a Local album or playlist detail can find the collection Play action grouped with its title, without changing how the action works.

**Acceptance scenarios**

1. **Given** a listener opens a Local album or playlist detail on a kiosk or landscape mobile viewport, **when** the header is displayed, **then** the artwork is on the left and the title is above the Play action to its right.
2. **Given** a listener opens a Local album or playlist detail on a narrow portrait viewport, **when** the header is displayed, **then** the artwork, title, and Play action appear from left to right.
3. **Given** a Local collection detail header, **when** the listener activates Play, **then** the existing contextual collection-play behavior, pending or disabled state, and inline playback-error behavior remain unchanged.

## Edge cases

- A collection title that wraps: the Play action remains grouped with the title according to the applicable viewport layout and remains accessible.
- A collection Play action that is disabled or pending: its existing state and interaction behavior remain unchanged after repositioning.
- A collection-play failure: the existing inline playback-error behavior remains unchanged after repositioning.

## Requirements

### Functional requirements

- **FR-001**: The system MUST reposition the Play action in Spotify album and playlist detail headers so that, on kiosk and landscape mobile viewports, collection artwork is left of a vertical title-then-Play grouping.
- **FR-002**: The system MUST reposition the Play action in Local album and playlist detail headers so that, on kiosk and landscape mobile viewports, collection artwork is left of a vertical title-then-Play grouping.
- **FR-003**: The system MUST arrange the artwork, title, and Play action in Spotify and Local album and playlist detail headers from left to right on narrow portrait mobile viewports.
- **FR-004**: The system MUST preserve the accessible name format `Play <collection>` for every collection Play action in the affected Spotify and Local detail headers.
- **FR-005**: The system MUST preserve existing collection-play behavior, labels, disabled and pending states, and inline playback-error behavior in the affected detail headers.
- **FR-006**: The system MUST keep presentation markup and styling within the frontend view layer, while preserving the existing views, hooks, and helpers module boundaries.
- **FR-007**: The system MUST provide focused automated view coverage for the repositioned Spotify and Local collection-detail headers across kiosk or landscape and narrow portrait layouts.
- **FR-008**: The system MUST limit changed user-visible surfaces to Spotify and Local album and playlist detail headers; this exclusivity is checked in changed frontend view and stylesheet files, excluding `specs/`.
- **FR-009**: The system MUST keep generated production assets within the existing release budget and verify the repositioned detail-header behavior against the generated production build.

## Out of scope

Collection grid cards; playback behavior, labels, disabled/pending states, and inline playback-error behavior; APIs, backend/source code, audio devices, volume, MPD, or systemd configuration.

## Success criteria

- **SC-001**: On an 800x480 kiosk viewport and landscape mobile viewports, each affected Spotify and Local album or playlist detail header presents artwork on the left with the title above Play to its right.
- **SC-002**: On narrow portrait mobile viewports, each affected Spotify and Local album or playlist detail header presents artwork, title, and Play in left-to-right order.
- **SC-003**: Every affected Play action retains an accessible name in the format `Play <collection>` and retains its pre-existing collection-play outcomes, including disabled, pending, and error outcomes.
- **SC-004**: Focused automated view coverage verifies the required layouts and preserved Play interaction for Spotify and Local detail headers.
- **SC-005**: The generated production build passes the existing release-budget verification without raising its budget.

## Assumptions

- “Narrow portrait mobile” means the existing frontend breakpoint for portrait detail-header layout; no breakpoint values are introduced or changed by this feature.
- “Kiosk and landscape mobile” includes the 800x480 kiosk and viewport widths outside the existing narrow portrait layout.
