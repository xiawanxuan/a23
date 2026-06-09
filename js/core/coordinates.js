const DEG2RAD = Math.PI / 180.0;
const RAD2DEG = 180.0 / Math.PI;
const PI2 = Math.PI * 2;

function degToRad(deg) {
    return deg * DEG2RAD;
}

function radToDeg(rad) {
    return rad * RAD2DEG;
}

function hoursToRad(hours) {
    return hours * 15 * DEG2RAD;
}

function radToHours(rad) {
    return rad * RAD2DEG / 15;
}

function normalizeAngle(angle) {
    while (angle < 0) angle += PI2;
    while (angle >= PI2) angle -= PI2;
    return angle;
}

function julianDate(date) {
    const d = date || new Date();
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const day = d.getUTCDate() + d.getUTCHours() / 24 + d.getUTCMinutes() / 1440 + d.getUTCSeconds() / 86400;

    let y = year;
    let m = month;
    if (m <= 2) {
        y -= 1;
        m += 12;
    }

    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);

    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function julianCentury(date) {
    const JD = julianDate(date);
    return (JD - 2451545.0) / 36525.0;
}

function gmst(date) {
    const JD = julianDate(date);
    const T = (JD - 2451545.0) / 36525.0;
    const gmstHours = 280.46061837 + 360.98564736629 * (JD - 2451545.0) + 0.0003032 * T * T;
    return normalizeAngle(degToRad(gmstHours));
}

function lmst(date, longitude) {
    const gmstRad = gmst(date);
    return normalizeAngle(gmstRad + degToRad(longitude));
}

function equatorialToHorizontal(ra, dec, lst, lat) {
    const ha = normalizeAngle(lst - ra);
    
    const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
    const alt = Math.asin(sinAlt);
    
    const cosAz = (Math.sin(dec) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat));
    const sinAz = -Math.cos(dec) * Math.sin(ha) / Math.cos(alt);
    
    let az = Math.atan2(sinAz, cosAz);
    az = normalizeAngle(az);
    
    return { az, alt };
}

function horizontalToXYZ(az, alt, radius = 1.0) {
    const x = radius * Math.cos(alt) * Math.sin(az);
    const y = radius * Math.sin(alt);
    const z = radius * Math.cos(alt) * Math.cos(az);
    return { x, y, z };
}

function equatorialToXYZ(ra, dec, radius = 1.0) {
    const x = radius * Math.cos(dec) * Math.cos(ra);
    const y = radius * Math.sin(dec);
    const z = radius * Math.cos(dec) * Math.sin(ra);
    return { x, y, z };
}

function xyzToEquatorial(x, y, z) {
    const dec = Math.asin(y);
    let ra = Math.atan2(z, x);
    ra = normalizeAngle(ra);
    return { ra, dec };
}

function rotateVector(vec, axis, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    
    const dot = vec.x * axis.x + vec.y * axis.y + vec.z * axis.z;
    const crossX = axis.y * vec.z - axis.z * vec.y;
    const crossY = axis.z * vec.x - axis.x * vec.z;
    const crossZ = axis.x * vec.y - axis.y * vec.x;
    
    return {
        x: vec.x * cos + crossX * sin + axis.x * dot * (1 - cos),
        y: vec.y * cos + crossY * sin + axis.y * dot * (1 - cos),
        z: vec.z * cos + crossZ * sin + axis.z * dot * (1 - cos)
    };
}

function precess(ra, dec, fromDate, toDate) {
    const T1 = julianCentury(fromDate);
    const T2 = julianCentury(toDate);
    const T = T2 - T1;
    
    const zeta = degToRad((2306.2181 + 1.39656 * T1 - 0.000139 * T1 * T1) * T / 3600);
    const z = degToRad((2306.2181 + 1.39656 * T1 - 0.000139 * T1 * T1) * T / 3600 + 
                        (0.30188 - 0.000344 * T1) * T * T / 3600 + 0.017998 * T * T * T / 3600);
    const theta = degToRad((2004.3109 - 0.85330 * T1 - 0.000217 * T1 * T1) * T / 3600 - 
                           (0.42665 + 0.000217 * T1) * T * T / 3600 - 0.041833 * T * T * T / 3600);
    
    const cosZeta = Math.cos(zeta);
    const sinZeta = Math.sin(zeta);
    const cosTheta = Math.cos(theta);
    const sinTheta = Math.sin(theta);
    const cosZ = Math.cos(z);
    const sinZ = Math.sin(z);
    
    const x = Math.cos(dec) * Math.cos(ra);
    const y = Math.cos(dec) * Math.sin(ra);
    const zVec = Math.sin(dec);
    
    const x1 = cosZeta * cosTheta * cosZ - sinZeta * sinZ;
    const y1 = sinZeta * cosTheta * cosZ + cosZeta * sinZ;
    const z1 = -sinTheta * cosZ;
    
    const x2 = -cosZeta * cosTheta * sinZ - sinZeta * cosZ;
    const y2 = -sinZeta * cosTheta * sinZ + cosZeta * cosZ;
    const z2 = sinTheta * sinZ;
    
    const x3 = cosZeta * sinTheta;
    const y3 = sinZeta * sinTheta;
    const z3 = cosTheta;
    
    const newX = x1 * x + x2 * y + x3 * zVec;
    const newY = y1 * x + y2 * y + y3 * zVec;
    const newZ = z1 * x + z2 * y + z3 * zVec;
    
    return xyzToEquatorial(newX, newY, newZ);
}

function angularDistance(ra1, dec1, ra2, dec2) {
    const dDec = dec2 - dec1;
    const dRa = ra2 - ra1;
    
    const a = Math.sin(dDec / 2) ** 2 + Math.cos(dec1) * Math.cos(dec2) * Math.sin(dRa / 2) ** 2;
    return 2 * Math.asin(Math.sqrt(a));
}

function formatRA(raRad) {
    let hours = raRad * RAD2DEG / 15;
    const h = Math.floor(hours);
    hours -= h;
    const m = Math.floor(hours * 60);
    const s = (hours * 60 - m) * 60;
    return `${h}h ${m}m ${s.toFixed(1)}s`;
}

function formatDec(decRad) {
    let deg = decRad * RAD2DEG;
    const sign = deg >= 0 ? '+' : '-';
    deg = Math.abs(deg);
    const d = Math.floor(deg);
    deg -= d;
    const m = Math.floor(deg * 60);
    const s = (deg * 60 - m) * 60;
    return `${sign}${d}° ${m}' ${s.toFixed(1)}"`;
}

export {
    DEG2RAD, RAD2DEG, PI2,
    degToRad, radToDeg,
    hoursToRad, radToHours,
    normalizeAngle,
    julianDate, julianCentury,
    gmst, lmst,
    equatorialToHorizontal,
    horizontalToXYZ,
    equatorialToXYZ,
    xyzToEquatorial,
    rotateVector,
    precess,
    angularDistance,
    formatRA, formatDec
};
