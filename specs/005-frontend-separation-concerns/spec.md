# Feature Specification: Frontend Separation of Concerns

**Feature Branch**: `005-frontend-separation-concerns`  
**Created**: 2026-10-28  
**Status**: Draft  
**Input**: User description: "Separate the monolithic frontend application into cohesive modules with clear responsibilities while preserving existing behavior."

## Clarifications

### Session 2026-10-28

- Q: What measurable limit should enforce the Raspberry Pi resource constraint? → A: Total first-party frontend JavaScript size must remain within 10% of the pre-refactor baseline.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preserve Playback Control (Priority: P1)

As a listener, I can continue to view current playback information and use every currently available playback control after the frontend is reorganized.

**Why this priority**: Playback and its controls are the application's primary purpose; a structural change must not regress them.

**Independent Test**: Exercise current-track display, playback state updates, seeking, volume changes, and available transport controls using the existing automated scenarios and representative application states.

**Acceptance Scenarios**:

1. **Given** a source reports an active track and its supported controls, **When** the application displays the now-playing screen, **Then** it shows the same playback information and only the controls supported by that source.
2. **Given** the listener changes playback position, volume, or playback state through an available control, **When** the source responds, **Then** the interface reflects the resulting playback state as it did before the reorganization.
3. **Given** the live connection temporarily fails and later returns, **When** playback information becomes available again, **Then** the interface recovers its current playback state without requiring the listener to reload the page.

---

### User Story 2 - Preserve Browsing and Collection Drill-Down (Priority: P1)

As a listener, I can browse Home, Library, and Search content, open a collection, page through its tracks, and start contextual playback exactly as before.

**Why this priority**: Browse and collection navigation are the main paths for choosing what to play.

**Independent Test**: Load each browse area, open representative album and playlist collections, navigate their available track pages, and start playback from an item.

**Acceptance Scenarios**:

1. **Given** browse content is available, **When** the listener opens Home, Library, or Search, **Then** the same content categories, results, loading states, and unavailable states are presented.
2. **Given** the listener selects a browsable collection, **When** its detail screen opens, **Then** the collection information and its tracks are displayed and additional available pages can be reached.
3. **Given** a track is selected from a collection, **When** the listener starts it, **Then** playback begins in the same collection context and the now-playing state updates.

---

### User Story 3 - Maintainable Feature Changes (Priority: P2)

As a maintainer, I can locate a frontend concern and change it without needing to modify unrelated connection, transport, browsing, detail, idle-display, or screen-rendering responsibilities.

**Why this priority**: The reorganization's value is safer, clearer future maintenance while preserving listener behavior.

**Independent Test**: Review the frontend boundaries and make a representative concern-local change while confirming unrelated user journeys remain unchanged.

**Acceptance Scenarios**:

1. **Given** a maintainer needs to change connection handling, transport behavior, browsing, collection detail, idle-display behavior, or a single screen, **When** they locate the responsible frontend area, **Then** its state/actions and screen presentation are separated from unrelated concerns.
2. **Given** a maintainer changes reusable frontend behavior, **When** automated checks run, **Then** the relevant behavior has focused automated coverage without requiring external services.

### Edge Cases

- A source that does not offer one or more transport capabilities must continue to hide or disable only the unsupported controls.
- Live playback updates may arrive while a browse request, detail request, pagination request, or user control request is in progress; the displayed state must remain coherent.
- A collection may have no tracks, an unavailable next page, or a failed detail request; the application must retain its existing user-facing fallback behavior.
- Idle-display timing and dim-screen behavior must continue to reset on the same user interactions and playback activity as before.
- Automated checks must use controlled responses and must not contact music providers, the playback device, or external artwork hosts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST preserve all existing listener-visible behavior for current playback display, live updates, connection recovery, and idle-display behavior.
- **FR-002**: The system MUST preserve all existing playback-control behavior, including capability-based availability of seek, volume, play/pause, next, and previous controls.
- **FR-003**: The system MUST preserve existing Home, Library, and Search browsing behavior, including their loading, empty, unavailable, and error states.
- **FR-004**: The system MUST preserve collection-detail loading, paging, track selection, and contextual playback behavior.
- **FR-005**: The frontend MUST separate connection/live state, transport controls, browsing/collections, collection detail, idle-display timing, screen presentation, and reusable presentation behavior into cohesive responsibilities.
- **FR-006**: The frontend entry point MUST remain the single public bootstrap location and MUST compose the separated responsibilities without exposing a new user-facing startup path.
- **FR-007**: The system MUST preserve existing backend and source-provider contracts, including source-agnostic transport capability handling and same-origin handling of artwork and secrets.
- **FR-008**: The reorganization MUST retain automated behavioral coverage for the existing pure frontend rules and listener-visible primary journeys; automated external I/O MUST remain mocked.
- **FR-009**: The reorganization MUST remain suitable for the deployed Raspberry Pi resource budget, MUST keep total first-party frontend JavaScript source size within 10% of the pre-refactor baseline, and MUST not introduce a new runtime dependency or user-facing startup step.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of existing automated frontend unit and end-to-end assertions pass after the reorganization, with no assertions removed solely to accommodate the change.
- **SC-002**: In representative supported and unsupported transport-capability states, listeners can complete each previously available playback action and cannot invoke an unsupported action.
- **SC-003**: In representative Home, Library, Search, and collection-detail states, listeners can complete the same browse-to-play journey as before, including a paginated collection journey.
- **SC-004**: Each of the seven named frontend responsibilities has one identifiable primary ownership area, and changing one responsibility does not require edits to unrelated responsibility areas.
- **SC-005**: The application continues to start through its existing single browser entry point with no additional listener setup or configuration.
- **SC-006**: The combined byte size of first-party JavaScript files served to the browser after the reorganization is no more than 110% of the combined pre-refactor `app.js` and `client-core.js` byte size, excluding unchanged vendored dependencies and test files.

## Assumptions

- This is a behavior-preserving maintenance feature; new listener workflows, backend endpoints, source-provider features, and visual redesign are out of scope.
- Existing supported browser environments continue to support the application's current module-loading approach.
- Current automated frontend tests are the regression baseline; assertions may move with their owned behavior but their expected outcomes remain unchanged.
- The deployed environment remains resource-constrained, so the work reuses existing runtime capabilities and avoids unnecessary resource growth.
- Detailed file names, internal interfaces, extraction order, and the final placement of genuinely shared rules are implementation-planning decisions, provided the functional boundaries in this specification are met.
