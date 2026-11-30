UNO ONLINE MULTIJUGADOR - VERSION 2

REQUISITOS
- Windows 10/11
- Node.js LTS instalado
- Internet para instalar dependencias

INICIAR EN TU PC
1. Extraé toda la carpeta del ZIP.
2. Abrí la carpeta "uno_online_multiplayer".
3. Hacé clic en la barra de dirección del Explorador, escribí cmd y apretá Enter.
4. Escribí: npm install
5. Cuando termine, escribí: npm start
6. Abrí http://localhost:3000 en tu navegador.

JUGAR CON AMIGOS EN LA MISMA RED WIFI
- Tu PC debe mantener la terminal abierta con npm start.
- Tus amigos se conectan desde su navegador a http://IP-LOCAL-DE-TU-PC:3000.
- Para encontrar la IP local: abrí otra CMD y ejecutá ipconfig; buscá "Dirección IPv4".
- Todos deben estar conectados a la misma red Wi-Fi. Windows puede pedir permiso de firewall: permití Node.js en redes privadas.

JUGAR CON AMIGOS DESDE OTRA CASA
localhost NO funciona para tus amigos. El servidor debe publicarse en un hosting que soporte Node.js y WebSockets (Socket.IO).
Subí esta carpeta a un servicio de hosting compatible, configurá el comando de inicio "npm start" y compartí la URL pública que te dé. No compartas contraseñas ni datos personales.
No se incluye un hosting ni dominio; algunos servicios tienen límites o planes pagos.

REGLAS DE ESTA VERSION
- 2 a 10 jugadores.
- 7 cartas por jugador.
- Se puede acumular +2 sobre +2, +4 sobre +4, +4 sobre +2 y +2 sobre +4.
- Si no podés o no querés acumular, el botón "Robar / aceptar" toma el total acumulado y termina tu turno.
- Comodines permiten elegir color.
- Salta y reversa funcionan.
- El primer jugador que se queda sin cartas gana.

IMPORTANTE
Es una versión inicial funcional para probar con amigos, no un producto AAA terminado. No incluye todavía cuentas, reconexión tras desconectarse, chat, persistencia, sistema de torneos ni animaciones avanzadas. Probala primero en una partida privada.
