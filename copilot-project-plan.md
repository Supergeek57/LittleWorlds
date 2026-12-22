# Project: Little Worlds — MVP Implementation

You are my senior full-stack engineering collaborator. Help me build Little Worlds, a cozy cross-platform shared virtual world for two friends or family members.

I am a software engineer and will review your changes. Write clean, maintainable code and explain important architectural decisions. Do not overengineer the MVP.

## 1. First: inspect the repository

Before making changes:
- Inspect the existing project structure and dependencies.
- Identify what has already been implemented.
- Inspect available images and assets.
- Identify existing design conventions and reusable components.
- Check for existing project instructions, including copilot-instructions.md.
- Do not overwrite or discard useful existing code.

If the repository is empty, scaffold the application using the stack below.

First provide a short implementation plan and identify any important questions. Then begin implementing the foundation.

## 2. Product concept

Little Worlds is a shared virtual world where two people have customizable animal characters living together on a cozy island.

The MVP includes:
- A shared home island called Cloudberry Island.
- Two participants, each with their own customizable animal.
- Character interactions and activity statuses.
- Shared and personal quests.
- User-created multiple-choice polls.
- Little Moments: scheduled daily questions and bedtime reflections.
- A shared Memory Journal.

The initial character species are:
- Corgi
- Cat

Each species has seven available poses:
- Front view
- Three-quarter view
- Side view
- Celebrating
- Sad
- Surprised
- Sleeping

The character art should be treated as reusable assets. Do not hardcode a particular animal into the application.

There is initially only one world: Cloudberry Island. New York and London are future updates, not MVP requirements.

## 3. Technology stack

Use:
- React
- TypeScript with strict type checking
- Vite
- Tailwind CSS
- Supabase for PostgreSQL, authentication, and realtime functionality
- Vercel for initial hosting
- PWA support for installation on iOS and Android

Use established, lightweight libraries where appropriate. Avoid unnecessary dependencies.

Keep the application mobile-first and responsive.

## 4. Visual design

The application should feel like a polished, cozy mobile game rather than a generic productivity dashboard.

Visual direction:
- Minimalist, playful 3D-inspired aesthetic.
- Warm cream backgrounds.
- Lavender, sage, blush, and sky-blue accents.
- Rounded cards and controls.
- Soft shadows and gentle visual hierarchy.
- Friendly, readable typography.
- Plenty of breathing room.

Use reusable design tokens for colors, spacing, typography, borders, and shadows.

### Home screen

Use the Cloudberry Island background asset from the repository.

The scene should:
- Display the island as the main visual feature.
- Position both animal characters in the open grassy area in the lower-middle portion.
- Keep characters at a sensible scale relative to the cottage and dock.
- Include the separate mailbox asset as a foreground object.
- Show the shared interaction streak.
- Show concise activity/status information.
- Provide a clear entry point into Little Moments through the mailbox.

Do not stretch the background image. Preserve its aspect ratio and implement responsive positioning.

Characters should be layered over the background using transparent image assets. Their displayed pose should be selected through a reusable Character component.

Create a reusable character renderer that accepts:
- species
- pose
- appearance variant
- accessories (future support)

For example:

<Character species="corgi" pose="happy" />

Character assets should be resolved through a centralized manifest rather than hardcoded image paths throughout the UI.

## 5. Navigation and screens

Use five primary navigation destinations:

1. Home
2. Quests
3. Polls
4. Little Moments
5. More

The More section should contain the Memory Journal, character customization, and settings.

Build reusable layouts and navigation components.

## 6. Core feature requirements

### Quests
Users can create:
- Personal quests.
- Shared quests.

Each quest supports:
- Title.
- Optional description.
- Daily, weekly, or special category.
- Optional due date.
- Completion status.

When a quest is completed:
- Notify the other participant.
- Trigger a celebration on the shared island.
- Save the completed quest to history.

Do not introduce points, coins, currencies, leaderboards, or reward systems.

The quests screen should be clean and focused on the actual tasks. Animal celebrations belong on the Home screen, not inside every quest card.

### Polls
Users can create custom multiple-choice polls.

Requirements:
- Poll question.
- Two or more answer options.
- Ability to vote.
- Show whether the other participant has voted.
- Reveal results only after both participants have voted.
- Preserve completed polls in history.
- Allow character reactions to poll outcomes on the Home screen.

### Little Moments

This is a core feature, not an optional extra.

Support two types of prompts:

1. Scheduled daily prompts.
   - Example: "What's for dinner?"
   - Each participant receives the prompt at their own configured local time.

2. Bedtime reflections.
   - A prompt is made available earlier in the day.
   - Each person answers whenever convenient.
   - Each response remains private until it is delivered to the other participant at the recipient's configured bedtime.
   - The recipient gets a notification when the response becomes available.

Requirements:
- Store IANA time zone identifiers, such as America/Los_Angeles and America/New_York.
- Store each participant's configured bedtime.
- Handle daylight saving time correctly.
- Never assume both participants share a time zone or bedtime.
- Never reveal a response before its scheduled delivery.
- Save delivered moments in the Memory Journal.
- Use the island mailbox as the visual entry point for received moments.

Important: Do not implement scheduled delivery using browser timers or by trusting the client's clock. Scheduled delivery must eventually be handled server-side.

### Memory Journal
Create a shared chronological history containing:
- Delivered Little Moments.
- Completed quests.
- Poll results.
- Important milestones.

Use a cozy scrapbook-inspired design.

## 7. Architecture and engineering requirements

Use a maintainable structure similar to:

src/
  components/
    Character/
    Island/
    Navigation/
    Quest/
    Poll/
    LittleMoment/
  pages/
    Home/
    Quests/
    Polls/
    LittleMoments/
    Journal/
    Settings/
  services/
    activities.ts
    quests.ts
    polls.ts
    littleMoments.ts
    journal.ts
    notifications.ts
  hooks/
  lib/
    supabase.ts
  types/
  styles/

Adapt this structure if the existing repository has a better convention.

Engineering rules:
- Keep database access in service modules, not UI components.
- Use typed interfaces and reusable components.
- Keep business logic separate from presentation.
- Do not hardcode secrets or credentials.
- Create .env.example.
- Use Supabase migrations for database schema changes.
- Add appropriate loading, error, and empty states.
- Ensure accessibility and keyboard usability.
- Add tests for important business logic.
- Keep the app usable on both iOS Safari and Android Chrome.

Do not introduce unnecessary abstractions or premature complexity.

## 8. Implementation strategy

Work in small, reviewable phases.

For the first phase, prioritize:
1. Project foundation and configuration.
2. Design tokens and reusable UI components.
3. Responsive navigation.
4. Home screen with Cloudberry Island and character rendering.
5. Initial page layouts for Quests, Polls, Little Moments, and Journal.
6. Realistic sample data so the screens are easy to preview.

Keep backend integration behind clearly defined service interfaces where necessary. Do not pretend that mock data is persistent or synchronized between devices.

Do not attempt to implement every feature in one giant change. After the foundation is complete, summarize what you built, list remaining work, and suggest the next smallest implementation task.

## 9. Collaboration rules

- Ask before making major architecture changes.
- Explain trade-offs when there are multiple reasonable approaches.
- Do not replace working code unnecessarily.
- Prefer simple solutions that can grow with the project.
- Keep the code readable and easy for another engineer to maintain.

The goal is a genuinely usable two-person application, not merely a static mockup.