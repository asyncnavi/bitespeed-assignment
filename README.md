# Bitespeed Identity Reconciliation Service

Identity reconciliation service that links customer contacts across multiple purchases using different email addresses and phone numbers.

## Requirements

- Node.js 18+
- npm

## Setup

1. Install dependencies:
```bash
npm install
```

2. Build the project:
```bash
npm run build
```

3. Start the server:
```bash
npm start
```

For development:
```bash
npm run dev
```

## API

### POST /identify

Identifies and links customer contacts.

**Request:**
```json
{
  "email": "string (optional)",
  "phoneNumber": "string (optional)"
}
```
