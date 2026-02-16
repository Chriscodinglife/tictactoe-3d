# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Rails 8 application featuring a modern 3D tic-tac-toe game with mouse-tracking effects. Built with Hotwire (Turbo + Stimulus), Bootstrap, and PostgreSQL.

## Tech Stack

- **Ruby:** 3.4.6
- **Rails:** 8.0.4
- **Node.js:** 25.6.1
- **Database:** PostgreSQL 17.6
- **Frontend:** Stimulus, Bootstrap 5, SASS
- **Build Tools:** esbuild (JS), SASS (CSS)
- **Asset Pipeline:** Propshaft
- **Background Jobs:** Solid Queue
- **Cache:** Solid Cache
- **WebSockets:** Solid Cable
- **Deployment:** Kamal with Thruster

## Development Commands

### Setup

**Docker Compose (Recommended):**
```bash
docker-compose up
docker-compose run web rails db:create db:migrate
```

**Local Development:**
```bash
brew bundle                    # Install system dependencies
mise install                   # Install Ruby/Node versions
bundle install                 # Install gems
yarn install                   # Install npm packages
rails db:create db:migrate     # Setup database
```

### Running the App

```bash
bin/dev                        # Start Rails + watch JS/CSS
# OR
docker-compose up              # Run with Docker
```

The `bin/dev` command runs Procfile.dev which starts:
- Rails server (port 3000) with debug mode enabled
- JS watcher (`yarn build --watch`)
- CSS watcher (`yarn watch:css`)

### Asset Building

```bash
yarn build                     # Build JS with esbuild
yarn build:css                 # Compile SASS + autoprefixer
yarn build:css:compile         # SASS compilation only
yarn build:css:prefix          # Autoprefixer only
yarn watch:css                 # Watch and rebuild CSS
```

### Code Quality

```bash
bin/rubocop                    # Ruby linting (Omakase style)
bin/brakeman                   # Security vulnerability scanning
```

### Database

```bash
rails db:create                # Create databases
rails db:migrate               # Run migrations
rails db:reset                 # Drop, create, migrate
rails dbconsole                # PostgreSQL console
```

The app uses `DATABASE_HOST` environment variable:
- Defaults to `localhost` for local development
- Set to `db` when running in Docker Compose

## Architecture

### Game Logic Architecture

The tic-tac-toe game uses a **Stimulus-first** architecture with no backend state:

1. **Controller:** `GameController#index` - Single action that renders the game view
2. **View:** `app/views/game/index.html.erb` - Static HTML with Stimulus data attributes
3. **Stimulus Controller:** `app/javascript/controllers/tictactoe_controller.js`
   - Manages all game state client-side
   - Handles win detection and game flow
   - Implements 3D mouse-tracking effects using CSS transforms
   - No API calls - fully client-side game

### Frontend Architecture

**Stimulus Controllers:**
- Located in `app/javascript/controllers/`
- Auto-registered via `controllers/index.js`
- Use data attributes for connecting to HTML: `data-controller="name"`, `data-name-target="element"`, `data-action="event->name#method"`

**Styles:**
- Main stylesheet: `app/assets/stylesheets/application.bootstrap.scss`
- Game styles: `app/assets/stylesheets/game.scss`
- Uses SASS with Bootstrap variables
- Features modern effects: glassmorphism, 3D transforms, gradients, animations

**Asset Pipeline:**
- JS built with esbuild: `app/javascript/*.* → app/assets/builds/application.js`
- CSS compiled with SASS: `app/assets/stylesheets/*.scss → app/assets/builds/application.css`
- Propshaft serves from `app/assets/builds/` in development

### Database Configuration

Uses Rails 8's new solid gems for persistence:
- **Solid Queue** - Background job processing (alternative to Sidekiq/Resque)
- **Solid Cache** - Database-backed caching (alternative to Redis/Memcached)
- **Solid Cable** - WebSocket connections (alternative to Redis for Action Cable)

All use separate PostgreSQL databases in production (see `config/database.yml`).

## Key Files

- `app/javascript/controllers/tictactoe_controller.js` - Game logic, mouse tracking, win detection
- `app/assets/stylesheets/game.scss` - All game UI styles with 3D effects
- `app/views/game/index.html.erb` - Game board HTML structure
- `config/database.yml` - Database config with `DATABASE_HOST` environment variable
- `docker-compose.yml` - Development environment with Postgres
- `Dockerfile.dev` - Development container
- `Dockerfile` - Production container (Kamal deployment)

## Development Patterns

### Adding New Game Features

When extending the tic-tac-toe game:
1. Add UI elements to `app/views/game/index.html.erb` with Stimulus data attributes
2. Add methods to `tictactoe_controller.js` for behavior
3. Style in `app/assets/stylesheets/game.scss`
4. Rebuild assets automatically via `bin/dev` watchers

### Adding New Stimulus Controllers

```bash
# Create new controller file
touch app/javascript/controllers/myfeature_controller.js
```

Controllers are auto-registered - no manual registration needed.

### Modifying Styles

The app uses a purple/pink gradient theme with glassmorphism. When adding styles:
- Use SASS variables defined in `game.scss` for consistency
- Follow the established pattern of glass backgrounds: `rgba(255, 255, 255, 0.1)` with `backdrop-filter: blur(10px)`
- Add animations for state changes to maintain the modern feel

## Deployment

Production deployment uses Kamal:
```bash
bin/kamal deploy               # Deploy to production
```

The production setup uses:
- Thruster as the web server (instead of nginx)
- Multi-stage Docker build (see `Dockerfile`)
- Environment variables for database credentials
