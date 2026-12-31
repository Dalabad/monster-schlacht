# Own server

One container serves the game and passes the messages between the players, so online games work in every network that can open the page. Players need no account.

## With a reverse proxy that you already have

    curl -O https://raw.githubusercontent.com/Dalabad/monster-schlacht/main/compose.yml
    docker compose up -d

The game listens on `127.0.0.1:8080`. Another address: `BIND=0.0.0.0:9000 docker compose up -d`.
The proxy has to pass on the host name and WebSockets. nginx:

    location / {
      proxy_pass http://127.0.0.1:8080;
      proxy_http_version 1.1;
      proxy_set_header Host $http_host;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_read_timeout 1h;
    }

## With Nginx Proxy Manager

It normally runs in a container itself, so the game joins its Docker network. `docker network ls` shows the name, often `npm_default` or `nginx-proxy-manager_default`. Next to `compose.yml`:

    printf 'NETWORK=npm_default\nNETWORK_EXISTS=true\n' > .env
    docker compose up -d

Then add a proxy host: scheme `http`, forward host name `monster-schlacht`, port `8080`, **Websockets Support on**, and under SSL a new certificate with Force SSL.

## Without a reverse proxy

Get `compose.yml` as above. Ports 80 and 443 must be free and reachable. Caddy gets the certificate by itself.

    echo DOMAIN=game.example.com > .env
    docker compose --profile https up -d

## Data

The volume `data` holds one SQLite file with the leaderboard and every player's name, best runs, weapon slots, golden acorns and settings. It survives restarts, updates and `docker compose down`. Only `docker compose down -v` deletes it.

Players have no login. Each browser makes up a secret player code; "Settings, Your player code" shows it (on large screens also on the leaderboard page), and entering it on another device brings everything along. Scores come from the players' browsers, so somebody with technical knowledge can send false ones.

Backup:

    docker compose stop game && docker compose cp game:/data ./backup && docker compose start game

## Game logs

Off by default. With a secret the server collects one log per game and player: heroes, cards (also the ones that were offered), health, what hurt and healed each hero, damage, monsters, connection gaps, frames per second and the name of the graphics card, but no player names. The newest 3000 are kept in the same database. Players can switch it off for themselves in the settings.

    echo LOG_KEY=$(openssl rand -hex 24) >> .env
    docker compose up -d

The secret stays on the server and is never sent to a browser. It is needed to read the logs, 100 at a time:

    curl -H "Authorization: Bearer $LOG_KEY" 'https://game.example.com/api/logs?after=0'

## Update

    docker compose up -d

It always fetches the newest container. Add `--profile https` after `compose` if you use Caddy.

## Sounds

The recorded sounds are all CC0: Kenney (kenney.nl) and, for the weapons, packs from opengameart.org (rubberduck, artisticdude, BMacZero, Medieval sound effects - Weapon Textures). Music and all other sounds are made by the game itself.
