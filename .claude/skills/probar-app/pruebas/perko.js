/** El par de Perko en la teoría: el recorrido se calcula, anda solo, se maneja a mano y termina en el otro dibujo. */
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export default async (p) => {
    const marco = document.createElement('iframe');
    marco.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
    document.body.append(marco);
    await new Promise((listo) => {
        marco.onload = listo;
        marco.src = 'teoria.html';
    });
    const doc = marco.contentDocument, $ = (id) => doc.getElementById(`theory-perko${id}`);
    const control = $('-position'), boton = $('-play'), texto = () => $('-result').textContent;
    for (let k = 0; k < 400 && control.disabled; k++) await esperar(30);
    p.exigir(!control.disabled, 'el recorrido se calcula');
    const ir = (donde) => {
        control.value = donde;
        control.dispatchEvent(new Event('input'));
        return texto();
    };
    const salida = {comienzo: texto()};
    boton.click();
    await esperar(400);
    boton.click();
    const parado = control.value;
    await esperar(100);
    p.exigir(Number(parado) > 0 && control.value === parado, 'anda y se detiene');
    salida.final = ir(control.max);
    const [uno, otro] = [...doc.querySelectorAll('#theory-perko canvas')].map((lienzo) => (
        lienzo.getContext('2d').getImageData(0, 0, lienzo.width, lienzo.height).data));
    const distintos = uno.filter((v, i) => i % 4 === 3 && Math.abs(v - otro[i]) > 200).length;
    p.exigir(distintos < 1500, `termina como el de al lado: ${distintos} píxeles`);
    marco.style.width = '390px';
    p.exigir(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, 'no se desborda en el celular');
    marco.style.width = '100%';
    salida.medio = ir(Math.round(control.max * 0.4));
    doc.getElementById('perko').scrollIntoView();
    return salida;
};
