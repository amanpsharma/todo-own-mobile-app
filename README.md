# ClearPath — Expo + Clerk + Supabase + Redux

A mobile-first todo app with category sharing, real-time sync, and per-permission collaboration.

## Tech Stack

| Layer     | Technology                     |
| --------- | ------------------------------ |
| Framework | Expo (React Native) SDK 54     |
| Auth      | Clerk (`@clerk/clerk-expo`)    |
| Database  | Supabase (PostgreSQL)          |
| State     | Redux Toolkit                  |
| UI        | Custom React Native components |

## Project Structure

```
src/
  components/
    TodoApp.js          # Root component, data fetching, polling
    TodoList.js         # List + swipe actions + shared-todo badges
    AddTodoForm.js      # Inline add form with category/priority chips
    EditTodoModal.js    # Edit sheet
    DeleteTodoModal.js  # Delete confirmation
    CategorySelector.js # Horizontal category filter bar
    CategoryModal.js    # Add / delete categories
    FiltersBar.js       # All / Active / Completed filter
    ShareModal.js       # Share a category with another user
    Header.js           # Top bar with search, share, dark mode, avatar
    LoginScreen.js      # Clerk sign-in screen
    Toast.js            # In-app toast notifications
    ErrorBoundary.js    # Error boundary wrapper
  config/
    supabase.js         # Supabase client (URL + anon key)
  constants/
    colors.js           # Light/dark theme + category/priority colors
  store/
    index.js
    slices/
      todosSlice.js     # Todos & categories — Supabase CRUD + selectors
      sharesSlice.js    # Share relationships — Supabase CRUD
      uiSlice.js        # Modal visibility, dark mode, toast
supabase/
  schema.sql            # Run once in Supabase SQL Editor to create tables
```

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Create `.env` in the project root (already gitignored):

```
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
```

### 3. Create Supabase tables

Open your Supabase dashboard → SQL Editor → New query, paste and run `supabase/schema.sql`.

This creates three tables (`todos`, `categories`, `shares`) and disables RLS.

### 4. Run the app

```bash
npm start          # Expo dev server
npm run ios        # iOS Simulator
npm run android    # Android Emulator
npm run web        # Browser
npm run clear      # Start with cleared cache
```

## Features

- **Todos** — add, edit, delete, toggle, swipe gestures, priority levels
- **Categories** — default set + custom user categories, filter by category
- **Search** — real-time text search across all todos
- **Dark mode** — system-aware toggle
- **Sharing** — share a category with another user by email; set Read / Write / Edit / Delete permissions
- **Shared todos** — appear inline with a `👥 from user` badge; action buttons shown only for permitted operations
- **Auto-sync** — polls every 5 s (foreground only) + immediate refetch on app foreground so shared changes appear promptly

## Database Schema

```
todos        id, uid (Clerk), text, category, priority, completed, due_date, created_at
categories   id, uid, name, created_at
shares       id, owner_uid, owner_email, category, viewer_email_lower, permissions[], created_at
```

> **Existing database?** Run this migration in the Supabase SQL Editor:
>
> ```sql
> alter table todos add column if not exists due_date date;
> ```

## Troubleshooting

**"could not find the table public.todos"** — Run `supabase/schema.sql` in your Supabase SQL Editor.

**Todos not loading** — Check that `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are set in `.env` and restart the Expo server.

**Sign-in not working** — Verify `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in `.env` and that your Clerk app has the correct redirect URL (`mytodomobileapp://`).

**Shared todos not updating** — The app polls every 5 seconds. Changes appear within one poll cycle. Switch away and back to the app for an immediate refresh.
