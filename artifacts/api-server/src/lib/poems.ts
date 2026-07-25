/**
 * Repertorio de poemas de respaldo para el Calm Corner.
 *
 * Se usan cuando la IA no está disponible — porque no hay integración de
 * Anthropic configurada o porque la llamada ha fallado. Están escritos en el
 * mundo lorquiano (la noche, la luna, el agua, el verde, la plata) para que la
 * experiencia siga siendo la misma aunque el poema no se genere al momento.
 */

const GENERAL: string[] = [
  "Las estrellas velan tu llanto,\ny la luna, hermana del silencio,\nteje con hilos de plata\nla calma que mereces.",

  "Llora, que el agua conoce el camino\nde vuelta hacia el mar.\nNada que se derrama de noche\nse pierde del todo.",

  "Hay un patio dentro de ti\ndonde todavía no ha llovido.\nDeja que la noche lo riegue\ny mañana verás qué verde.",

  "No te asustes del temblor:\nasí suenan los olivos\ncuando el viento los visita\ny se marcha sin llevarse nada.",

  "Que tu pecho sea alberca\ny no cántaro roto.\nLo que hoy te desborda\nmañana será tu reflejo.",
];

const BY_TYPE: Record<string, string[]> = {
  "Tristeza": [
    "La pena tiene raíces\npero también tiene estaciones.\nEsta noche es de invierno;\nno siempre lo será.",

    "Deja la tristeza en el alféizar,\nque le dé el aire.\nHasta lo más oscuro\nse aclara al ventilarse.",
  ],

  "Estrés": [
    "Suelta el nudo, corazón,\nque nadie te está midiendo el tiempo.\nLa noche es larga\ny tiene sitio para ti.",

    "Para el molino un momento.\nEl trigo espera,\nel río espera,\ny tú también puedes esperarte.",
  ],

  "Felicidad": [
    "Hay lágrimas que son cosecha:\nagua que sobra\nporque el corazón\nya no da más de sí de tan lleno.",

    "Llorar de alegría\nes el modo que tiene el alma\nde aplaudirse a sí misma\nsin hacer ruido.",
  ],

  "Nostalgia": [
    "Lo que fue no se ha ido:\nse ha vuelto luna.\nMíralo desde lejos\ny que no te queme.",

    "Guardas un naranjo\nen una ciudad que ya no existe.\nSigue dando fruto\ncada vez que lo nombras.",
  ],

  "Frustración": [
    "No todos los muros son tuyos.\nAlgunos ya estaban ahí\ncuando llegaste,\ny no los levantaste tú.",

    "Golpea el aire si hace falta,\nque el aire no guarda rencor.\nDespués respíralo:\ntambién sabe curar.",
  ],

  "Película/Arte": [
    "Alguien contó una historia\ny encontró tu nombre dentro.\nEso no es debilidad:\neso es tener el alma despierta.",

    "Lloras por algo inventado\ny sin embargo el agua es cierta.\nLa belleza también duele,\ny está bien que duela.",
  ],

  "Cortando cebolla": [
    "Hoy la culpa es de la cebolla,\ny está bien que lo sea.\nNo todas las lágrimas\nnecesitan explicación.",

    "Qué buen invento la cocina:\nun sitio donde llorar\nsin que nadie pregunte\npor qué.",
  ],
};

/** Bendición final según lo fuerte que haya sido el lloro. */
const CLOSINGS: Record<"suave" | "medio" | "fuerte", string> = {
  suave: "Descansa. Ya está.",
  medio: "Respira hondo. Lo has soltado.",
  fuerte: "Has sido valiente. Ahora, calma.",
};

/**
 * Elige un poema del repertorio. La selección es determinista a partir de
 * `seed`, así que dos personas que lloran por lo mismo el mismo día no reciben
 * necesariamente el mismo texto, pero recargar no cambia el poema.
 */
export function fallbackPoem(opts: { intensity: number; cryType?: string | null; seed?: number }): string {
  const pool = (opts.cryType && BY_TYPE[opts.cryType]) ? BY_TYPE[opts.cryType] : GENERAL;
  const seed = opts.seed ?? Date.now();
  const poem = pool[Math.abs(Math.floor(seed)) % pool.length];

  const closing = opts.intensity >= 9 ? CLOSINGS.fuerte
    : opts.intensity >= 5 ? CLOSINGS.medio
    : CLOSINGS.suave;

  return `${poem}\n\n${closing}`;
}
