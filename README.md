# my-deck

Panel para una tablet parada al lado del escritorio. Muestra el uso de Claude, Codex, Grok y Railway o Cursor, el estado de la Mac y el día de [HQ](https://hq.galfredev.com) cuando está conectado.

La Mac lee las sesiones y sirve la página. La tablet solo necesita un navegador.

## Cómo usarlo

- Tocá un asistente para ver el origen de la lectura, el uso y la fecha de reinicio en hora de Córdoba. El selector cambia entre cupo usado y disponible. Las alertas siempre dependen de lo usado. Dentro del detalle, tocá el personaje para saludarlo.
- El botón de reproducción arranca un Pomodoro de 25 minutos. Tocá el tiempo para elegir 15, 25 o 50 minutos, o un descanso de 5. Podés pausar y reanudar. Cuando termina un bloque, queda listo el descanso, que empieza cuando tocás reproducir. La hora de fin o el tiempo en pausa quedan guardados en ese navegador si permite almacenamiento local.
- Podés pausar el movimiento desde la barra superior. Si el dispositivo pide movimiento reducido, el panel lo respeta automáticamente. Las fuentes y las ilustraciones se sirven desde la Mac.
- La barra superior te permite consultar HQ, actualizar las lecturas y entrar o salir de pantalla completa. La actualización respeta la caché del agente.
- Tocá el indicador de conexión para ver cuándo se recibieron las métricas y los cupos por separado. Si alguna consulta falla, el panel marca la última lectura y reintenta a los 2, 4 y 8 segundos, hasta un máximo de 10 segundos para la Mac y 15 para las IA. También vuelve a consultar al recuperar la red o volver a la pestaña. La Mac tiene que seguir despierta y accesible en la misma dirección.
- En ese mismo panel, «Medir fluidez» vuelve a la pantalla principal y cuenta los cuadros que el navegador solicita durante tres segundos. Es una estimación local del ritmo de animación, no una medición de cuadros presentados por la GPU. No envía resultados.
- Si quedó abierta una versión anterior, recargá la página completa una vez. La flecha circular dentro de Deck actualiza solo las lecturas.

## Probar en paralelo

Para probar cambios solo en la Mac sin reemplazar al agente del puerto 4747, ejecutá `HOST=127.0.0.1 PORT=4757 npm start` y abrí [la vista local](http://127.0.0.1:4757). Corré `node --test` para verificar los cálculos.

En el modo normal el servidor escucha en todas las interfaces y no pide contraseña. Usalo en una red de confianza. Cualquier equipo con acceso al puerto puede leer el estado de la Mac y, si configuraste HQ, sus totales. La vista principal muestra solamente el número de tareas de hoy. Los importes aparecen al tocar HQ.

## Cómo era PhoneBox, y en qué se parece

[PhoneBox](https://github.com/ersinkoc/phonebox) hace lo mismo en dos piezas:

- Un agente en la computadora (el de ellos es .NET). Lee sesiones, cupos y el resto, y sirve una página en la red local.
- La pantalla es un WebView de Android, o el navegador de la tablet si se prende el panel web. Las dos muestran esa página. Los comandos se quedan en la computadora.

Si la computadora está apagada o dormida, la tablet no tiene de dónde leer. PhoneBox tampoco sigue vivo en la nube.

Este repo es esa idea, más chica y sin la grilla de widgets: Node en la Mac, página en el puerto `4747`, tablet en la misma Wi-Fi.

## Qué tiene que estar prendido

| Pieza | Para qué |
| --- | --- |
| La Mac, despierta y enchufada | Ahí están las sesiones de los proveedores. Sin la Mac no hay cupo que mostrar. |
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

La página pide `/api/state` cada 30 segundos. El servidor comparte las consultas entre dispositivos. Actualiza Codex, Grok y HQ como máximo una vez por minuto, Claude cada 5 minutos y Railway cada 10. Durante fallas temporales de Claude, Grok y Railway, marca la hora de la última lectura válida y la descarta al reiniciar el ciclo o pasar 30 minutos.

La sección Mi Mac consulta `/api/system` cada 10 segundos mientras la pestaña esté visible. La CPU se mide durante al menos 300 ms. La memoria es una estimación en GiB a partir de páginas activas, cableadas y comprimidas de `vm_stat`. El disco muestra el espacio ocupado en el volumen del usuario, en GB decimales. La batería y la fuente de alimentación salen de `pmset`. Una raya indica que la lectura no está disponible.

- **Claude.** `GET https://api.anthropic.com/api/oauth/usage` con el token que ya tiene Claude Code (`~/.claude/.credentials.json` o el llavero `Claude Code-credentials`). No refresca el token.
- **Codex.** El `rollout-*.jsonl` más nuevo bajo `~/.codex/sessions` que traiga `rate_limits`.
- **Grok.** `~/.grok/auth.json` y `GET https://cli-chat-proxy.grok.com/v1/billing?format=credits`. Si venció la sesión local predeterminada, Deck intenta renovarla mediante `grok models` sin enviar prompts.
- **Railway.** Si usás la CLI de Homebrew en la Mac, iniciá sesión con `railway login` y guardá los workspaces elegidos en `~/.config/my-deck/railway-workspace`. Cada línea lleva un ID y, opcionalmente, un espacio seguido de un alias corto. El primero corresponde a las barras de alerta y tope. El segundo aparece en el pie. Al tocar la tarjeta se ven todos con su nombre de Railway, consumo, proyección y cierre de ciclo. Los gastos y umbrales de cada workspace se consultan por separado. Reiniciá el agente. Deck consulta `railway usage --workspace <id> --json` y compara el uso de cómputo actual con la alerta por correo y el tope que detiene servicios. La proyección es la estimación de factura de Railway. Deck no modifica los límites.
- **Cursor.** Se usa cuando no hay workspace de Railway configurado. El plan sale de `state.vscdb`. Si la API rechaza la sesión con un 401, la tarjeta conserva el plan y avisa que falta el cupo.
- **Actividad.** Fecha de los jsonl recientes de Claude, Codex y Grok, y el último rol. No se muestra el texto del chat.
- **HQ.** Ejecutá `node scripts/connect-hq.mjs` en la Mac y elegí «Solo lectura». Deck solicita `hq:read` con OAuth y PKCE. Guarda y renueva la sesión en `~/.config/my-deck/hq-session.json` con modo 0600. Si revocás el acceso, repetí la vinculación. La Mac recibe `hq_hoy` y descarta las listas antes de guardar el resumen en memoria o enviarlo a la tablet. El agente mantiene la compatibilidad con `HQ_TOKEN` o `~/.config/my-deck/hq-token` cuando no hay una sesión OAuth.

Antigravity y Hermes no tienen un cupo que leer, y no están en el panel.

## Seguirlo con otra gente

No hay dependencias. Hace falta Node 20 o más.

```bash
git clone git@github.com:valentinogalfre/my-deck.git
cd my-deck
npm start
```

Cada quien lo corre en su Mac: los cupos salen de su home, no de un servidor compartido. Cada persona vincula su propia cuenta de HQ.

- `server/collect.mjs` lee las fuentes y arma el JSON.
- `server/system.mjs` toma las muestras de la Mac.
- `server/index.mjs` sirve `public/`, `/api/state` y `/api/system`.
- `public/` es la página. No hay build.

Los logos de las marcas están para reconocer la tarjeta en el escritorio. Siguen siendo de cada empresa. El SVG de Railway proviene de [Simple Icons](https://simpleicons.org/icons/railway.svg).
