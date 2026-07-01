# Synapse Overview

## What is Synapse?

Synapse is an interactive visual debugger for AI conversations. Instead of showing logs and traces, it visualizes how an AI remembers, forgets, retrieves, updates, and loses information over time.

The goal is to make invisible AI behavior visible through an interactive replay interface.

---

## Problem

When an AI gives an incorrect answer during a long conversation, developers have very little visibility into why it happened.

Current tools mainly provide logs, traces, and prompt inspection, but they do not clearly explain how conversation context evolved.

---

## Solution

Synapse converts AI conversations into a timeline of cognition events.

Examples:

- Memory Created
- Memory Updated
- Memory Retrieved
- Memory Forgotten
- Memory Conflict
- Memory Restored

These events are replayed visually so developers can understand exactly where an AI began making mistakes.

---

## Target Users

- AI Engineers
- LLM Developers
- AI Researchers
- Agent Developers

---

## Tech Stack

Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS
- React Flow
- Framer Motion

Backend
- FastAPI
- Python

Database
- Amazon Aurora PostgreSQL

Deployment
- Vercel
- Docker

---

## Goals

- Visualize AI cognition
- Explain failures visually
- Production-ready architecture
- Clean engineering
- Memorable demo

---

## Non Goals

- Build another chatbot
- Replace LangSmith
- Benchmark LLMs
- Build another RAG framework