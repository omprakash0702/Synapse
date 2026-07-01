# System Design

## High Level Architecture

Frontend
↓
FastAPI Backend
↓
Cognition Engine
↓
Amazon DynamoDB
---

## Components

Frontend
- UI
- Graph
- Timeline

Backend
- API
- Cognition Engine
- Replay Engine

Database
- Sessions
- Messages
- Memories
- Events

---

## Flow

User Message

↓

LLM

↓

Memory Extraction

↓

Event Generation

↓

Database

↓

Replay API

↓

Visualization

---

## Design Principles

- Clean Architecture
- SOLID
- Repository Pattern
- Service Layer
- Event Driven Memory Tracking

---

## Folder Structure

frontend/

backend/

docs/

docker/