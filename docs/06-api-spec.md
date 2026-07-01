# API Specification

## Main Endpoints

POST /chat

POST /sessions

GET /sessions

GET /timeline/{session_id}

GET /graph/{session_id}

GET /events/{session_id}

---

## Response Format

Success

Error

Validation Error

---

## Authentication

Simple JWT authentication.

---

## Validation

Pydantic models

Zod on frontend