# Spec: Accountable

This is the single description of Accountable as it stands today: what it does, how it behaves and how it looks. It is the first thing to read. It is built on `docs/TECH_STACK.md` and styled with the project brand skill (`.claude/skills/brand/SKILL.md`). When the product changes, this file changes with it.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

A business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional.

It has five sections (Dashboard, Organizations, Contacts, Deals, Pipeline) and four kinds of record (organization, contact, deal, activity), described below. It ships with realistic sample data and runs locally with no internet connection. Every change is kept in a local database, and one command resets the data to the sample data.

Not in the product: sign-in, user accounts or several users; a phone layout; following the device's own dark mode setting; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Index

This file is the summary. The detail lives in one file per area in `docs/specs/`. Section names mentioned inside those files ("Screens", "Look and feel", "concern 3" and so on) refer to the area files listed here. Read this file first, then only the area files the current change touches.

| Area | File | What it holds |
|---|---|---|
| Design decisions | [decisions.md](specs/decisions.md) | The twelve settled decisions |
| Scope | [scope.md](specs/scope.md) | Goals, non-goals and what comes later |
| Data model and rules | [data-model.md](specs/data-model.md) | Storage conventions, stage rules, deletes, validation |
| Organizations | [organizations.md](specs/organizations.md) | The record, its table, its page and its form |
| Contacts | [contacts.md](specs/contacts.md) | The record, its table, its page and its form |
| Deals | [deals.md](specs/deals.md) | The record, its table, its page and its form |
| Activities | [activities.md](specs/activities.md) | The record, the timeline and the log form |
| API | [api.md](specs/api.md) | Endpoints and the dashboard figures |
| Shell and screens | [shell.md](specs/shell.md) | Screen size, routes, sidebar, dark mode toggle |
| Tables and detail pages | [tables.md](specs/tables.md) | Search, sort, add, edit, delete; detail page layout |
| Forms | [forms.md](specs/forms.md) | Behaviour shared by every form |
| Dashboard | [dashboard.md](specs/dashboard.md) | The home screen and its charts |
| Pipeline | [pipeline.md](specs/pipeline.md) | The board and drag and drop |
| Look and feel | [look-and-feel.md](specs/look-and-feel.md) | Chosen mockup, colour tokens, dark mode, tone, accessibility |
| Sample data | [sample-data.md](specs/sample-data.md) | What the seed creates |
| Running it | [running.md](specs/running.md) | Commands and project layout |
| Testing | [testing.md](specs/testing.md) | What each test layer covers |
