const PASSWORD_SETS = [
    'ABCDEFGHJKLMNPQRSTUVWXYZ',
    'abcdefghijkmnopqrstuvwxyz',
    '23456789',
    '!@#$%&*?-_',
];

function randomIndex(max: number): number {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0] % max;
}

/**
 * Contraseña aleatoria con al menos una mayúscula, minúscula, número y símbolo.
 * Usa `crypto.getRandomValues` (no `Math.random`) y omite caracteres ambiguos (0/O, 1/l/I).
 */
export function generatePassword(length = 16): string {
    const all = PASSWORD_SETS.join('');
    const chars = PASSWORD_SETS.map((set) => set[randomIndex(set.length)]);
    while (chars.length < length) chars.push(all[randomIndex(all.length)]);
    for (let i = chars.length - 1; i > 0; i--) {
        const j = randomIndex(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
}
