# Replay Engine

Converts the stored cognition events into a playable sequence of frames for the frontend.

## Responsibilities

- **Timeline** — orders all events chronologically, assigns step numbers
- **Frames** — converts each event into a self-contained snapshot (graph state + active event)
- **Engine** — orchestrates timeline + frames, returns the full replay payload

## Replay Flow

```
Session events (from DB)
        ↓
   TimelineBuilder   — orders events, builds step index
        ↓
   FrameGenerator    — one frame per event, each frame contains full graph state at that point
        ↓
   Replay payload    — returned by GET /timeline/{session_id}
```

## Controls supported

Play, Pause, Next, Previous, Jump To Event

The frontend drives playback client-side using the frames returned by this engine.
