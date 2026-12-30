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

## Without a reverse proxy

Get `compose.yml` as above. Ports 80 and 443 must be free and reachable. Caddy gets the certificate by itself.

    echo DOMAIN=game.example.com > .env
    docker compose --profile https up -d

## Update

    docker compose up -d

It always fetches the newest container. Add `--profile https` after `compose` if you use Caddy.
