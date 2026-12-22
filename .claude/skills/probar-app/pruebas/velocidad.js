/** Velocidad del giro común y del giro en 4D: arrancan suaves y llegan mucho más rápido. */
export default async (p) => {
    const {session} = p.app, salida = {};
    const avance = (leer, cuadros = 30) => {
        const antes = leer();
        p.cuadros(cuadros);
        return leer() - antes;
    };
    p.cargar('trefoil');
    p.cuadros(150);
    p.exigir(p.$('four-speed').disabled && p.$('rotation-speed').disabled, 'sin girar no hay velocidad que elegir');

    p.cambiar('auto-rotate', true);
    let girado = 0;
    const rotar = session.rotate.bind(session);
    session.rotate = (eje, angulo) => {
        girado += angulo;
        rotar(eje, angulo);
    };
    const giroLento = avance(() => girado);
    p.cambiar('rotation-speed', p.$('rotation-speed').max);
    const giroRapido = avance(() => girado);
    p.exigir(Math.abs(giroRapido / giroLento - 16) < 0.5, 'el giro común llega a 16 veces la velocidad inicial');
    delete session.rotate;
    p.cambiar('auto-rotate', false);
    p.exigir(p.$('rotation-speed').disabled, 'al dejar de girar se deshabilita');

    p.cambiar('four', true);
    const enCuatroLento = avance(() => session.fourAngle);
    p.cambiar('four-speed', p.$('four-speed').max);
    const enCuatroRapido = avance(() => session.fourAngle);
    p.exigir(Math.abs(enCuatroRapido / enCuatroLento - 8) < 0.5, 'el 4D llega a 8 veces la velocidad inicial');
    salida.controles = ['four-speed', 'rotation-speed'].map((id) => p.$(id).value).join(' ');
    return salida;
};
