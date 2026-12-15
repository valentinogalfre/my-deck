# my-deck

Panel para una tablet parada al lado del escritorio. Muestra el cupo de Claude, Codex, Grok y Cursor, y el día de [HQ](https://hq.galfredev.com) cuando hay token.

La tablet no calcula nada. Es un navegador apuntando a una página que sirve esta Mac.

## Cómo era PhoneBox, y en qué se parece

[PhoneBox](https://github.com/ersinkoc/phonebox) hace lo mismo en dos piezas:

- Un agente en la computadora (el de ellos es .NET). Lee sesiones, cupos y el resto, y sirve una página en la red local.
- La pantalla es un WebView de Android, o el navegador de la tablet si se prende el panel web. Las dos muestran esa página. Los comandos se quedan en la computadora.

Si la computadora está apagada o dormida, la tablet no tiene de dónde leer. PhoneBox tampoco sigue vivo en la nube.

Este repo es esa idea, más chica y sin la grilla de widgets: Node en la Mac, página en el puerto `4747`, tablet en la misma Wi-Fi.

## Qué tiene que estar prendido

| Pieza | Para qué |
| --- | --- |
| La Mac, despierta y enchufada | Ahí están las sesiones de Claude, Codex, Grok y Cursor. Sin la Mac no hay cupo que mostrar. |
| El proceso `node server/index.mjs` | Sirve la página y `GET /api/state`. |
| La tablet, en la misma Wi-Fi (o en Tailscale) | Solo abre la URL. No se instala nada. |

Cerrar la tapa de la Mac la duerme, y la tablet se queda con el último número. El agente de abajo usa `caffeinate` para que, enchufada, no se duerma por inactividad. La tapa cerrada igual la duerme.

El servidor no vive en un VPS a propósito. Los tokens no salen de esta máquina.

## Dejarlo siempre activo

En esta Mac, una sola vez:

```bash
./scripts/install-agent.sh
```

Eso copia un LaunchAgent a `~/Library/LaunchAgents` y lo carga. Arranca al iniciar sesión y se levanta de nuevo si el proceso se cae. Los logs quedan en `~/Library/Logs/my-deck.log`.

Para pararlo:

```bash
launchctl bootout gui/$UID/com.galfredev.my-deck
```

Para verlo a mano, sin el agente:

```bash
npm start
```

Al prender imprime las URL: `127.0.0.1` para esta Mac, y cada IPv4 de la red para la tablet. La de la Wi-Fi es la que hay que abrir en el navegador de la tablet. Si el router cambia la IP, vale la que imprime el proceso en ese arranque. Tailscale aparece como otra dirección, útil si la tablet no está en la misma Wi-Fi.

La primera vez que la tablet entra, el firewall de macOS puede pedir permiso para que `node` acepte conexiones. Ese clic es en la Mac. El `node` de Homebrew ya está permitido; el de nvm, que es el que usa este repo, puede pedir el cartel.

## La tablet

Nada que instalar. Chrome, la URL de la Wi-Fi, agregarla a la pantalla de inicio y dejar la pantalla despierta. La tablet puede ir enchufada al lado de la mesa. No tiene que estar unida por cable a la Mac.

## Qué mide

La página pide `/api/state` cada 30 segundos. El servidor vuelve a leer como máximo una vez por minuto.

- **Claude.** `GET https://api.anthropic.com/api/oauth/usage` con el token que ya tiene Claude Code (`~/.claude/.credentials.json` o el llavero `Claude Code-credentials`). No refresca el token.
- **Codex.** El `rollout-*.jsonl` más nuevo bajo `~/.codex/sessions` que traiga `rate_limits`.
- **Grok.** `~/.grok/auth.json` y `GET https://cli-chat-proxy.grok.com/v1/billing?format=credits`. No refresca el token.
- **Cursor.** El plan sale de `state.vscdb`. El porcentaje de uso hoy no entra: la API responde 401. La tarjeta lo dice, no inventa un número.
- **Actividad.** Fecha de los jsonl recientes de Claude, Codex y Grok, y el último rol. No se muestra el texto del chat.
- **HQ.** Si existe `~/.config/my-deck/hq-token` (o `HQ_TOKEN`), llama a `hq_hoy` en `https://hq.galfredev.com/api/mcp`. El token se crea en HQ → Ajustes → Integraciones → MCP. No va en el repo ni en el chat.

Antigravity y Hermes no tienen un cupo que leer, y no están en el panel.

## Seguirlo con otra gente

No hay dependencias. Hace falta Node 20 o más.

```bash
git clone git@github.com:valentinogalfre/my-deck.git
cd my-deck
npm start
```

Cada quien lo corre en su Mac: los cupos salen de su home, no de un servidor compartido. HQ solo aparece si esa persona tiene su propio token en `~/.config/my-deck/hq-token`.

- `server/collect.mjs` lee las fuentes y arma el JSON.
- `server/index.mjs` sirve `public/` y `/api/state`.
- `public/` es la página. No hay build.

Los logos de las marcas están para reconocer la tarjeta en el escritorio. Siguen siendo de cada empresa.
