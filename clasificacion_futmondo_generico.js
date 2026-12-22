const { chromium } = require('playwright');
const fs = require('fs');

// ARGUMENTOS DE CONSOLA
const args = process.argv.slice(2);
const usuarioArgumento = args[0];
const passwordArgumento = args[1];

if (!usuarioArgumento || !passwordArgumento) {
    console.error('[ERROR] Faltan parametros obligatorios.');
    process.exit(1);
}

// FUNCION PARA HACER CLIC EN FLUTTER
async function clickFlutter(page, relativeX, relativeY, descripcion) {
    const flutter = page.locator('flutter-view');

    console.log('[ESPERA] Buscando Flutter para: ' + descripcion);

    await flutter.waitFor({
        state: 'visible',
        timeout: 20000
    });

    const rect = await flutter.boundingBox();

    if (!rect) {
        throw new Error('No se encuentra la vista de Flutter');
    }

    const x = rect.x + rect.width * relativeX;
    const y = rect.y + rect.height * relativeY;

    console.log('[CLICK] ' + descripcion);

    await page.mouse.click(x, y);
}

// EJECUCION PRINCIPAL
(async function () {

    console.log('[INICIO] Extraccion para: ' + usuarioArgumento);

    const browser = await chromium.launch({
        headless: true
    });

const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: {
        width: 1280,
        height: 720
    },
    screen: {
        width: 1280,
        height: 720
    }
});

    const page = await context.newPage();

    let datosGuardados = false;

    // CAPTURA DE LA RESPUESTA DE EQUIPOS
    page.on('response', async function (response) {

        if (response.url().includes('/championship/teams')) {

            try {
                console.log('[API CAPTURADA] Datos de equipos detectados');

                const jsonResponse = await response.json();

                const equipos = Array.isArray(jsonResponse)
                    ? jsonResponse
                    : (
                        jsonResponse.teams ||
                        jsonResponse.answer?.teams ||
                        jsonResponse.answer ||
                        []
                    );

                if (!Array.isArray(equipos) || equipos.length === 0) {
                    console.log('[ERROR] No se reconoce la lista de equipos');
                    return;
                }

                const clasificacionLimpia = equipos.map(function (eq, index) {
                    return {
                        posicion: index + 1,
                        nombreEquipo: eq.name || eq.team_name || 'Desconocido',
                        usuario: eq.user?.name || eq.username || 'Sin usuario',
                        puntos: eq.points || eq.total_points || 0,
                        valorEquipo: eq.teamValue || eq.value || 0
                    };
                });

                const usuarioUsado = usuarioArgumento
                    .split('@')[0]
                    .replace(/[^a-zA-Z0-9_-]/g, '');

                const hoy = new Date();

                const año = hoy.getFullYear();
                const mes = String(hoy.getMonth() + 1).padStart(2, '0');
                const dia = String(hoy.getDate()).padStart(2, '0');

                const fecha = año + '-' + mes + '-' + dia;

                const nombreArchivo =
                    'clasificacion_' + usuarioUsado + '_' + fecha + '.json';

                const registro = {
                    usuario_sesion: usuarioUsado,
                    fecha_captura: hoy.toISOString(),
                    datos: clasificacionLimpia
                };

                fs.writeFileSync(
                    nombreArchivo,
                    JSON.stringify(registro, null, 2),
                    'utf-8'
                );

                console.log('[EXITO] Archivo generado: ' + nombreArchivo);
                console.log('Equipos guardados: ' + clasificacionLimpia.length);

                datosGuardados = true;

            } catch (error) {
                console.log('[ERROR API] ' + error.message);
            }
        }
    });

    try {

        // PASO 1: ABRIR FUTMONDO
        console.log('[PASO 1] Abriendo Futmondo');

        await page.goto('https://futmondo.com');

        // PASO 2: PULSAR JUGAR
        console.log('[PASO 2] Pulsando Jugar');

        await page.getByRole('link', {
            name: '¡Jugar!',
            exact: true
        }).click();

        // PASO 3: ESPERAR FLUTTER
        console.log('[PASO 3] Esperando Flutter');

        await page.locator('flutter-view').waitFor({
            state: 'visible',
            timeout: 30000
        });

        await page.waitForTimeout(3000);

        // PASO 4: JUGAR FLUTTER
        console.log('[PASO 4] Pulsando Jugar Flutter');

        await clickFlutter(page, 0.53008, 0.88276, 'Jugar Flutter');

        await page.waitForTimeout(3000);

        // PASO 5: ABRIR LOGIN
        console.log('[PASO 5] Abriendo login');

        await clickFlutter(page, 0.49688, 0.17471, 'Contenedor login');

        await page.waitForTimeout(2000);

        // PASO 6: INTRODUCIR USUARIO
        console.log('[PASO 6] Introduciendo usuario');

        await clickFlutter(page, 0.503, 0.274, 'Campo usuario');

        await page.keyboard.type(usuarioArgumento, {
            delay: 50
        });

        // PASO 7: INTRODUCIR CONTRASEÑA
        console.log('[PASO 7] Introduciendo contraseña');

        await clickFlutter(page, 0.503, 0.382, 'Campo contraseña');

        await page.keyboard.type(passwordArgumento, {
            delay: 50
        });

        // PASO 8: ACCEDER
        console.log('[PASO 8] Pulsando ACCEDER');

        await clickFlutter(page, 0.570, 0.901, 'Boton ACCEDER');

        await page.waitForTimeout(6000);

        // PASO 9: OMITIR PRECONFIGURACION
        console.log('[PASO 9] Comprobando preconfiguracion');

        try {
            await clickFlutter(
                page,
                0.49319,
                0.89037,
                'Omitir preconfiguracion'
            );

            await page.waitForTimeout(3000);

        } catch (error) {
            console.log('[INFO] No se ha omitido preconfiguracion');
        }

        // PASO 10: ABRIR EQUIPOS
        console.log('[PASO 10] Abriendo EQUIPOS');

        await clickFlutter(
            page,
            0.72891,
            0.25694,
            'EQUIPOS'
        );

        await page.waitForTimeout(7000);

        // COMPROBAR RESULTADO
        if (datosGuardados) {
            console.log('[FINALIZADO] Clasificacion guardada correctamente');
        } else {
            console.log('[AVISO] No se ha detectado la respuesta de equipos');
        }

    } catch (error) {

        console.log('[ERROR GENERAL] ' + error.message);

    } finally {

        console.log('[FIN] Cerrando navegador');
        await browser.close();

    }

})();