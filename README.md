# Tictactoe

A Rails-based tic-tac-toe game.

## Setup

### Option 1: Docker Compose (Recommended)

The easiest way to get started:

```bash
docker-compose up
```

This will start both the Rails app and PostgreSQL. The app will be available at [http://localhost:3000](http://localhost:3000).

**First time setup:**

```bash
docker-compose run web rails db:create db:migrate
```

### Option 2: Local Development

**Prerequisites:**

1. Install Homebrew:
   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```

2. Install dependencies:
   ```bash
   brew bundle
   ```

3. Install and configure Mise:
   ```bash
   curl https://mise.run | sh
   mise install
   ```

4. Install bundler:
   ```bash
   gem install bundler
   bundle install
   ```

**Start PostgreSQL:**

```bash
docker run -d \
  -p 5432:5432 \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=postgres \
  --name tic_tac_toe_pg \
  postgres:17.6
```

**Setup database and start app:**

```bash
rails db:create db:migrate
bin/dev
```

## Development

- **Start app:** `bin/dev` (local) or `docker-compose up` (Docker)
- **Run tests:** `rails test`
- **Rails console:** `rails console`
- **Database console:** `rails dbconsole`

## Useful Commands

- Check PostgreSQL connection: `lsof -i :5432`
- Stop Docker Compose: `docker-compose down`
- View logs: `docker-compose logs -f web`
