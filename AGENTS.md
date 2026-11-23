<!-- SPECKIT START -->
Active feature: `016-fix-playback-accuracy`.

- Feature specification: `specs/016-fix-playback-accuracy/spec.md`
- Implementation plan: `specs/016-fix-playback-accuracy/plan.md`
- Planning context and decisions: `specs/016-fix-playback-accuracy/research.md`
- Interface contract: `specs/016-fix-playback-accuracy/contracts/playback-state.md`

Preserve source-adapter -> hub -> API -> frontend layering. Spotify device
identity stays in `SoloistSource`; use state revisions for client elapsed-time
anchoring; retain built-asset and target-hardware verification requirements.
<!-- SPECKIT END -->
