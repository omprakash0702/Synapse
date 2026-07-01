"""
Replay Engine package.

External callers (ReplayService) import from here:

    from app.replay.engine import ReplayEngine, make_engine
    from app.replay.serializer import serialize_result
    from app.replay.models import ReplayResult

Internal pipeline components (timeline builder, graph builder) are not
part of the public surface — import them only inside the replay package.
"""