# Feature Specification: Esbuild Production Build

**Feature Branch**: `006-esbuild`  
**Created**: 2026-10-31  
**Status**: Draft  
**Input**: User description: "Add an esbuild production build pipeline for the Countertop Streamer frontend."

## Clarifications

### Session 2026-10-31

- Q: How should release verification react when the production JavaScript or CSS exceeds its declared baseline? → A: Fail if either output's raw or gzip size exceeds its corresponding baseline.
- Q: What makes a production asset set valid and current at server startup? → A: A build-completion manifest and all declared output files exist.
- Q: What reproducibility guarantee must repeated builds provide when inputs are unchanged? → A: Every generated file is byte-for-byte identical.
- Q: Where must the mandatory release-verification gate run? → A: Both CI and the documented pre-deployment workflow.
- Q: How must a build handle an existing production asset set? → A: Build a clean staged asset set, then replace the existing set only after a successful build.

### Session 2026-11-04

- Q: Should the production size gate compare the bundle, which embeds Preact,
  against development source bytes that exclude Preact? → A: No. The gate is
  concerned only with production assets and compares generated JavaScript and
  CSS against checked-in approved production limits. The first deterministic
  build establishes those initial limits; raising one requires an explicit
  source-controlled change.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Use the Production Interface (Priority: P1)

As a listener using the deployed Countertop Streamer, I can use the complete
touch interface from production assets without a behavior change from local
development.

**Why this priority**: The appliance must continue to provide its core
playback and browsing experience when deployed, while no longer exposing its
development files to kiosk users.

**Independent Test**: Start the application in its production configuration
and complete the existing automated touch-interface journey against the
production assets.

**Acceptance Scenarios**:

1. **Given** a production deployment has current build output, **When** a
   listener opens the touch interface, **Then** the application verifies the
   build-completion manifest and all declared outputs, serves only production
   assets, and displays the same initial screen and states as the development
   configuration.
2. **Given** the touch interface is using production assets, **When** a
   listener uses supported playback controls or completes a browse-to-play
   journey, **Then** the interface retains the same capability-aware behavior
   and user-visible results as in development.
3. **Given** a listener's browser requests a development source module or
   source map from the production asset location, **When** the request is
   made, **Then** that development artifact is not served.

---

### User Story 2 - Produce a Repeatable Release Asset Set (Priority: P1)

As a maintainer preparing a deployment, I can create the complete optimized
frontend asset set through one documented project command.

**Why this priority**: A repeatable release process prevents hand-prepared
assets from drifting from the frontend source and keeps the Pi deployment
small and reliable.

**Independent Test**: From a clean dependency installation, run the documented
build command twice and confirm each run produces the required production
assets without manual file copying or browser-side build tooling.

**Acceptance Scenarios**:

1. **Given** the frontend source and declared dependencies are available,
   **When** a maintainer runs the documented production-build command,
   **Then** it produces the application JavaScript and stylesheet in the
   designated production-output location.
2. **Given** a build completes, **When** the maintainer examines the generated
   output, **Then** it contains no source maps and includes all application
   code needed by the browser without runtime network dependency loading.
3. **Given** a maintainer repeats the build without changing its inputs,
   **When** the command completes, **Then** every generated file, including the
   build-completion manifest, is byte-for-byte identical to the prior build
   without manual intervention.

---

### User Story 3 - Guard the Pi Resource Budget (Priority: P2)

As a maintainer, I can verify that the production frontend remains within the
approved production size budget and works before it is deployed to the
resource-limited appliance.

**Why this priority**: The Raspberry Pi shares limited memory and CPU with
audio services, so a successful build alone is insufficient evidence that the
release is suitable for deployment.

**Independent Test**: Run the release verification path, inspect its recorded
raw and gzip-compressed sizes against the checked-in production limits, and
run the existing browser test journey against the built asset set.

**Acceptance Scenarios**:

1. **Given** production assets have been built, **When** release verification
   runs, **Then** it records the raw and gzip-compressed sizes of the
   JavaScript and stylesheet outputs, compares each measurement with its
   corresponding checked-in approved production limit, and fails if any output
   exceeds that limit.
2. **Given** the existing automated browser suite runs against production
   assets, **When** it exercises playback and browse behavior, **Then** all
   existing assertions pass using controlled external responses.
3. **Given** the same browser suite runs during local development, **When** it
   completes, **Then** it continues to exercise the unbundled development
   frontend independently of the production-assets pass.

### Edge Cases

- A production process starts before a current production asset set exists; it
  must fail safely rather than silently serving development source files.
- A stale output from an earlier build must not leave source maps or obsolete
  assets available to deployed browsers; a successful build replaces the
  complete prior asset set rather than updating it in place.
- A build failure must leave a clear failure signal for the maintainer and
  must not be treated as a releasable asset set or replace the last valid
  production asset set.
- The production asset set must include the UI's required client dependency
  code without requiring a CDN, an external network request, or a browser-side
  build step.
- Existing automated browser verification must retain mocked external I/O and
  must not depend on the Pi, music providers, or external artwork hosts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a repeatable, documented command that
  creates the complete production frontend asset set from the current frontend
  sources and declared dependencies. Repeated builds with unchanged inputs
  MUST produce byte-for-byte identical generated files, including the
  build-completion manifest.
- **FR-002**: The production asset set MUST contain optimized application
  JavaScript and CSS, including the UI dependency code required by the browser,
  without a runtime CDN dependency or browser-side build process.
- **FR-003**: The application MUST preserve the existing unbundled frontend
  source path for local development and its existing automated checks.
- **FR-004**: The application MUST serve the generated production asset set,
  and only that set, whenever its production configuration is enabled.
- **FR-005**: Production output MUST not contain or serve source maps,
  development source modules, or manually copied browser dependency artifacts.
- **FR-006**: A production startup without a valid current production asset
  set MUST fail clearly and MUST NOT fall back to serving development sources.
  An asset set is valid and current only when a build-completion manifest and
  every output declared by that manifest exist.
- **FR-007**: The existing automated browser suite MUST run both against the
  development source path and against the production asset set, retaining
  controlled/mock-only external I/O in both passes.
- **FR-008**: Release verification MUST report raw and gzip-compressed sizes
  for generated `app.js` and `app.css`, compare each measurement with its
  corresponding checked-in approved production limit, and fail if either
  output's raw or gzip-compressed size exceeds that limit. Raising a limit MUST
  require an explicit source-controlled change.
- **FR-009**: The change MUST preserve source-agnostic transport controls,
  same-origin artwork behavior, secret handling, and existing frontend
  listener-visible behavior.
- **FR-010**: One shared release-verification command MUST run in both
  continuous integration and the documented pre-deployment workflow. The
  command MUST enforce the production build, size limits, and built-asset
  browser verification.
- **FR-011**: The build MUST create a clean staged asset set and replace the
  existing production asset set only after the new build succeeds. A failed
  build MUST preserve the last valid production asset set and return a clear
  failure signal.

### Production Asset Requirements *(include for frontend production changes)*

- **PAR-001**: The system MUST use esbuild to bundle and minify the frontend
  JavaScript application entry point and stylesheet into `backend/web/dist/`;
  the deployed server MUST serve only those generated production assets.
- **PAR-002**: The production JavaScript and CSS MUST omit source maps and
  have raw and gzip-compressed sizes reported against checked-in approved
  production limits during release verification.
- **PAR-003**: Automated browser verification MUST exercise the built asset
  set separately from the existing development-source verification.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A maintainer can produce the complete production JavaScript and
  stylesheet with one documented project command and no manual file-copying
  steps.
- **SC-002**: The existing automated browser assertions pass in both the
  development-source run and the production-assets run, with external I/O
  mocked in both runs, when the shared release-verification command runs in
  continuous integration and before deployment.
- **SC-003**: In production configuration, 100% of browser-served frontend
  JavaScript and CSS requests resolve to generated production assets; requests
  for source maps and development source modules are not served.
- **SC-004**: Each production build reports raw and gzip-compressed sizes for
  the JavaScript and CSS outputs and fails release verification if any output
  exceeds its corresponding checked-in approved production limit in either
  measurement.
- **SC-005**: The production asset set requires no runtime internet
  connection, CDN, or browser-side build tooling to load the touch interface.

## Assumptions

- This feature is a behavior-preserving release-pipeline change; new listener
  workflows, backend APIs, source-adapter behavior, and visual redesign are
  out of scope.
- The designated production-output location is `backend/web/dist/`; frontend
  source files remain the source of truth and are not overwritten by builds.
- The exact mechanism for selecting development versus production asset
  serving, build command names, and continuous-integration wiring are planning
  decisions, provided they satisfy the functional and production asset
  requirements.
- The first successful deterministic production build establishes the initial
  checked-in limits: JavaScript 33,659 raw / 12,365 gzip bytes and CSS 11,512
  raw / 3,271 gzip bytes. Development-source transfer size is not part of the
  production resource gate.
- The existing automated browser suite remains the production behavior
  regression suite; a separate duplicate smoke-test suite is out of scope.
