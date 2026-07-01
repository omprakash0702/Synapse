# Database Design

## Selected Database

Amazon Aurora PostgreSQL

---

## Why Aurora

- Relational data
- Transactions
- JSONB support
- Easy joins
- Strong querying
- Production ready

---

## Main Tables

users

sessions

messages

memory_nodes

memory_events

graph_edges

---

## Relationships

User
→ Sessions

Session
→ Messages

Session
→ Memory Nodes

Memory Node
→ Events

Memory Node
→ Graph Connections

---

## Indexes

- Session ID
- Timestamp
- Memory ID

---

## Future

Add partitioning for very large conversations.