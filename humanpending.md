# Conexiones opcionales

- **Grok.** El agente no encontró una sesión vigente. Abrí Grok en la Mac e iniciá sesión si te lo pide. La próxima lectura vuelve a comprobar el cupo automáticamente.

- **Cursor.** La consulta de uso respondió HTTP 401 en esta Mac. Revisá la sesión en la aplicación de Cursor y volvé a autenticarte si te lo pide. Pasado un minuto, actualizá Deck y abrí el detalle de Cursor. Si sigue el 401, queda pendiente revisar la compatibilidad del proveedor. No copies cookies ni tokens.
- **galfredev HQ.** Si querés ver el resumen en la tablet, generá un token en HQ → Ajustes → Integraciones → MCP. Guardalo únicamente en la Mac en `~/.config/my-deck/hq-token`, fuera del repositorio. Después de un minuto, abrí HQ en Deck y comprobá la lectura. Habilitalo solo en una red de confianza porque el panel muestra importes y la primera tarea.
