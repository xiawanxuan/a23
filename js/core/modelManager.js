import { DEG2RAD, hoursToRad } from './coordinates.js';

const ECLIPTIC_OBLIQUITY = 23.4393 * DEG2RAD;

function createRingVertices(radius, segments = 128, startAngle = 0, endAngle = Math.PI * 2, color = [1.0, 0.8, 0.5]) {
    const positions = [];
    const colors = [];

    for (let i = 0; i <= segments; i++) {
        const t = startAngle + (endAngle - startAngle) * (i / segments);
        const x = radius * Math.cos(t);
        const z = radius * Math.sin(t);
        positions.push(x, 0, z);
        colors.push(...color);
    }

    return { positions, colors };
}

function createTiltedRingVertices(radius, tiltAngle, tiltAxis = 'x', segments = 128, color = [1.0, 0.8, 0.5]) {
    const positions = [];
    const colors = [];
    const cosTilt = Math.cos(tiltAngle);
    const sinTilt = Math.sin(tiltAngle);

    for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        let x = radius * Math.cos(angle);
        let y = 0;
        let z = radius * Math.sin(angle);

        if (tiltAxis === 'x') {
            const newY = y * cosTilt - z * sinTilt;
            const newZ = y * sinTilt + z * cosTilt;
            y = newY;
            z = newZ;
        } else if (tiltAxis === 'z') {
            const newX = x * cosTilt - y * sinTilt;
            const newY = x * sinTilt + y * cosTilt;
            x = newX;
            y = newY;
        }

        positions.push(x, y, z);
        colors.push(...color);
    }

    return { positions, colors };
}

function createDoubleRing(innerRadius, outerRadius, segments = 128, color = [1.0, 0.8, 0.5]) {
    const positions = [];
    const colors = [];

    for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        positions.push(innerRadius * cosA, 0, innerRadius * sinA);
        colors.push(...color);

        positions.push(outerRadius * cosA, 0, outerRadius * sinA);
        colors.push(...color);
    }

    const linePositions = [];
    const lineColors = [];

    for (let i = 0; i < segments; i++) {
        const i0 = i * 2;
        const i1 = i * 2 + 1;
        const i2 = (i + 1) * 2;
        const i3 = (i + 1) * 2 + 1;

        linePositions.push(
            positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2],
            positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]
        );
        lineColors.push(...color, ...color);

        linePositions.push(
            positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2],
            positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]
        );
        lineColors.push(...color, ...color);

        linePositions.push(
            positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2],
            positions[i3 * 3], positions[i3 * 3 + 1], positions[i3 * 3 + 2]
        );
        lineColors.push(...color, ...color);
    }

    return { positions: linePositions, colors: lineColors };
}

class ModelManager {
    constructor(renderer) {
        this.renderer = renderer;
        this.models = {};
        this.modelTransforms = {};
    }

    createArmillarySphere() {
        const renderer = this.renderer;
        const rings = [];
        const R = 1.5;
        const goldColor = [1.0, 0.82, 0.45];
        const lightGold = [1.0, 0.88, 0.55];
        const bronzeColor = [0.85, 0.65, 0.35];
        const darkBronze = [0.7, 0.5, 0.25];
        const redCopper = [0.9, 0.45, 0.3];

        const outerEquatorRing = createDoubleRing(R * 1.18, R * 1.22, 128, darkBronze);
        const outerEquatorBuffer = renderer.createLineBuffer(outerEquatorRing.positions, outerEquatorRing.colors);
        rings.push({ buffer: outerEquatorBuffer, name: '外赤道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const middleEquatorRing = createRingVertices(R * 1.10, 128, 0, Math.PI * 2, bronzeColor);
        const middleEquatorBuffer = renderer.createLineBuffer(middleEquatorRing.positions, middleEquatorRing.colors);
        middleEquatorBuffer.type = 'lineLoop';
        rings.push({ buffer: middleEquatorBuffer, name: '中赤道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.5 });

        const innerEquatorRing = createRingVertices(R * 1.02, 128, 0, Math.PI * 2, goldColor);
        const innerEquatorBuffer = renderer.createLineBuffer(innerEquatorRing.positions, innerEquatorRing.colors);
        innerEquatorBuffer.type = 'lineLoop';
        rings.push({ buffer: innerEquatorBuffer, name: '内赤道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const eclipticRing = createTiltedRingVertices(R * 1.0, ECLIPTIC_OBLIQUITY, 'x', 128, [1.0, 0.92, 0.5]);
        const eclipticBuffer = renderer.createLineBuffer(eclipticRing.positions, eclipticRing.colors);
        eclipticBuffer.type = 'lineLoop';
        rings.push({ buffer: eclipticBuffer, name: '黄道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const eclipticInnerRing = createTiltedRingVertices(R * 0.95, ECLIPTIC_OBLIQUITY, 'x', 128, lightGold);
        const eclipticInnerBuffer = renderer.createLineBuffer(eclipticInnerRing.positions, eclipticInnerRing.colors);
        eclipticInnerBuffer.type = 'lineLoop';
        rings.push({ buffer: eclipticInnerBuffer, name: '黄道内规', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const meridianRing = createTiltedRingVertices(R * 1.15, Math.PI / 2, 'x', 128, goldColor);
        const meridianBuffer = renderer.createLineBuffer(meridianRing.positions, meridianRing.colors);
        meridianBuffer.type = 'lineLoop';
        rings.push({ buffer: meridianBuffer, name: '子午环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.5 });

        const youyouRing = createTiltedRingVertices(R * 1.15, Math.PI / 2, 'z', 128, bronzeColor);
        const youyouBuffer = renderer.createLineBuffer(youyouRing.positions, youyouRing.colors);
        youyouBuffer.type = 'lineLoop';
        rings.push({ buffer: youyouBuffer, name: '卯酉环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const horizonRing = createDoubleRing(R * 0.92, R * 0.98, 128, darkBronze);
        const horizonBuffer = renderer.createLineBuffer(horizonRing.positions, horizonRing.colors);
        rings.push({ buffer: horizonBuffer, name: '地平环', transform: { rotationX: Math.PI / 2 - 0.6, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 3.0 });

        const fourYouOuterRing = createTiltedRingVertices(R * 0.88, Math.PI / 2, 'z', 128, goldColor);
        const fourYouOuterBuffer = renderer.createLineBuffer(fourYouOuterRing.positions, fourYouOuterRing.colors);
        fourYouOuterBuffer.type = 'lineLoop';
        rings.push({ buffer: fourYouOuterBuffer, name: '四游外环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const fourYouInnerRing = createTiltedRingVertices(R * 0.82, Math.PI / 2, 'z', 128, lightGold);
        const fourYouInnerBuffer = renderer.createLineBuffer(fourYouInnerRing.positions, fourYouInnerRing.colors);
        fourYouInnerBuffer.type = 'lineLoop';
        rings.push({ buffer: fourYouInnerBuffer, name: '四游内环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const equatorDegreeMarks = this._createDegreeMarks(R * 1.10, 0, goldColor, darkBronze);
        const equatorDegreeBuffer = renderer.createLineBuffer(equatorDegreeMarks.positions, equatorDegreeMarks.colors);
        rings.push({ buffer: equatorDegreeBuffer, name: '赤道刻度', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const eclipticDegreeMarks = this._createDegreeMarks(R * 1.0, ECLIPTIC_OBLIQUITY, [1.0, 0.9, 0.5], darkBronze);
        const eclipticDegreeBuffer = renderer.createLineBuffer(eclipticDegreeMarks.positions, eclipticDegreeMarks.colors);
        rings.push({ buffer: eclipticDegreeBuffer, name: '黄道刻度', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const meridianDegreeMarks = this._createDegreeMarks(R * 1.15, Math.PI / 2, goldColor, darkBronze, 'x');
        const meridianDegreeBuffer = renderer.createLineBuffer(meridianDegreeMarks.positions, meridianDegreeMarks.colors);
        rings.push({ buffer: meridianDegreeBuffer, name: '子午刻度', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const sightTube = this._createSightTube(R * 0.80, 0.035, 24, goldColor);
        const sightTubeBuffer = renderer.createLineBuffer(sightTube.positions, sightTube.colors);
        rings.push({ buffer: sightTubeBuffer, name: '窥管', transform: { rotationX: 0.5, rotationY: 0.3, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const crossHair = this._createCrossHair(R * 0.05, R * 0.78, goldColor);
        const crossHairBuffer = renderer.createLineBuffer(crossHair.positions, crossHair.colors);
        rings.push({ buffer: crossHairBuffer, name: '窥管十字丝', transform: { rotationX: 0.5, rotationY: 0.3, scale: [1, 1, 1] }, lineWidth: 0.8 });

        const polePositions = [0, -R * 1.25, 0, 0, R * 1.25, 0];
        const poleColors = [...darkBronze, ...darkBronze];
        const poleBuffer = renderer.createLineBuffer(polePositions, poleColors);
        rings.push({ buffer: poleBuffer, name: '天极轴', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 3.0 });

        const poleTopDecoration = this._createPoleDecoration(R * 0.12, R * 1.25, goldColor);
        const poleTopBuffer = renderer.createLineBuffer(poleTopDecoration.positions, poleTopDecoration.colors);
        rings.push({ buffer: poleTopBuffer, name: '北极装饰', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const baseStructure = this._createBaseStructure(R * 1.3, R * 0.35, 12, darkBronze, bronzeColor);
        const baseBuffer = renderer.createLineBuffer(baseStructure.positions, baseStructure.colors);
        rings.push({ buffer: baseBuffer, name: '基座', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const supportPillars = this._createSupportPillars(R * 1.10, R * 0.45, 6, bronzeColor, goldColor);
        const supportBuffer = renderer.createLineBuffer(supportPillars.positions, supportPillars.colors);
        rings.push({ buffer: supportBuffer, name: '支柱', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const dragonDecorations = this._createDragonDecorations(R * 1.15, R * 0.5, redCopper);
        const dragonBuffer = renderer.createLineBuffer(dragonDecorations.positions, dragonDecorations.colors);
        rings.push({ buffer: dragonBuffer, name: '龙饰', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const centerSphere = this._createCenterSphere(R * 0.08, 16, goldColor);
        const centerSphereBuffer = renderer.createLineBuffer(centerSphere.positions, centerSphere.colors);
        rings.push({ buffer: centerSphereBuffer, name: '同心球', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        this.models.armillary = rings;
        this.modelTransforms.armillary = { rotationX: 0, rotationY: 0, scale: [1, 1, 1] };

        return rings;
    }

    _createDegreeMarks(radius, tiltAngle, majorColor, minorColor, tiltAxis = 'x') {
        const positions = [];
        const colors = [];
        const cosTilt = Math.cos(tiltAngle);
        const sinTilt = Math.sin(tiltAngle);

        for (let deg = 0; deg < 360; deg += 1) {
            const angle = deg * DEG2RAD;
            const isMajor = deg % 30 === 0;
            const isMedium = deg % 10 === 0;
            const innerR = isMajor ? radius * 0.92 : isMedium ? radius * 0.95 : radius * 0.97;
            const outerR = radius;

            let x1 = innerR * Math.cos(angle);
            let y1 = 0;
            let z1 = innerR * Math.sin(angle);

            let x2 = outerR * Math.cos(angle);
            let y2 = 0;
            let z2 = outerR * Math.sin(angle);

            if (tiltAxis === 'x') {
                const newY1 = y1 * cosTilt - z1 * sinTilt;
                const newZ1 = y1 * sinTilt + z1 * cosTilt;
                y1 = newY1;
                z1 = newZ1;

                const newY2 = y2 * cosTilt - z2 * sinTilt;
                const newZ2 = y2 * sinTilt + z2 * cosTilt;
                y2 = newY2;
                z2 = newZ2;
            } else if (tiltAxis === 'z') {
                const newX1 = x1 * cosTilt - y1 * sinTilt;
                const newY1 = x1 * sinTilt + y1 * cosTilt;
                x1 = newX1;
                y1 = newY1;

                const newX2 = x2 * cosTilt - y2 * sinTilt;
                const newY2 = x2 * sinTilt + y2 * cosTilt;
                x2 = newX2;
                y2 = newY2;
            }

            positions.push(x1, y1, z1, x2, y2, z2);

            const color = isMajor ? majorColor : minorColor;
            colors.push(...color, ...color);
        }

        return { positions, colors };
    }

    _createSightTube(length, radius, segments, color) {
        const positions = [];
        const colors = [];

        for (let i = 0; i <= segments; i++) {
            const t = (i / segments) * Math.PI * 2;
            const x = radius * Math.cos(t);
            const z = radius * Math.sin(t);
            positions.push(x, -length, z);
            positions.push(x, length, z);
            colors.push(...color, ...color);
        }

        for (let i = 0; i < segments; i++) {
            const i0 = i * 2;
            const i1 = (i + 1) * 2;
            positions.push(
                positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2],
                positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]
            );
            colors.push(...color, ...color);

            positions.push(
                positions[(i0 + 1) * 3], positions[(i0 + 1) * 3 + 1], positions[(i0 + 1) * 3 + 2],
                positions[(i1 + 1) * 3], positions[(i1 + 1) * 3 + 1], positions[(i1 + 1) * 3 + 2]
            );
            colors.push(...color, ...color);
        }

        const endRing1 = createRingVertices(radius * 1.1, segments, 0, Math.PI * 2, color);
        for (let i = 0; i < endRing1.positions.length; i += 3) {
            positions.push(endRing1.positions[i], -length, endRing1.positions[i + 2]);
            colors.push(...color);
        }

        const endRing2 = createRingVertices(radius * 1.1, segments, 0, Math.PI * 2, color);
        for (let i = 0; i < endRing2.positions.length; i += 3) {
            positions.push(endRing2.positions[i], length, endRing2.positions[i + 2]);
            colors.push(...color);
        }

        return { positions, colors };
    }

    _createCrossHair(innerRadius, outerRadius, color) {
        const positions = [
            -outerRadius, 0, 0, outerRadius, 0, 0,
            0, -outerRadius, 0, 0, outerRadius, 0
        ];
        const colors = [...color, ...color, ...color, ...color];

        return { positions, colors };
    }

    _createPoleDecoration(radius, yPos, color) {
        const positions = [];
        const colors = [];
        const segments = 16;

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            positions.push(radius * Math.cos(angle), yPos, radius * Math.sin(angle));
            colors.push(...color);
        }

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            positions.push(radius * 0.5 * Math.cos(angle), yPos + radius * 0.3, radius * 0.5 * Math.sin(angle));
            colors.push(...color);
        }

        const linePositions = [];
        const lineColors = [];

        for (let i = 0; i < segments; i++) {
            linePositions.push(
                positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2],
                positions[(i + 1) * 3], positions[(i + 1) * 3 + 1], positions[(i + 1) * 3 + 2]
            );
            lineColors.push(...color, ...color);

            const j = i + segments + 1;
            linePositions.push(
                positions[j * 3], positions[j * 3 + 1], positions[j * 3 + 2],
                positions[(j + 1) * 3], positions[(j + 1) * 3 + 1], positions[(j + 1) * 3 + 2]
            );
            lineColors.push(...color, ...color);

            linePositions.push(
                positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2],
                positions[j * 3], positions[j * 3 + 1], positions[j * 3 + 2]
            );
            lineColors.push(...color, ...color);
        }

        return { positions: linePositions, colors: lineColors };
    }

    _createBaseStructure(baseRadius, baseHeight, segments, darkColor, lightColor) {
        const positions = [];
        const colors = [];

        const bottomRing = createRingVertices(baseRadius, segments, 0, Math.PI * 2, darkColor);
        positions.push(...bottomRing.positions);
        colors.push(...bottomRing.colors);

        const bottomRingInner = createRingVertices(baseRadius * 0.85, segments, 0, Math.PI * 2, darkColor);
        positions.push(...bottomRingInner.positions);
        colors.push(...bottomRingInner.colors);

        const topRing = createRingVertices(baseRadius * 0.55, segments, 0, Math.PI * 2, lightColor);
        for (let i = 0; i < topRing.positions.length; i += 3) {
            positions.push(topRing.positions[i], baseHeight, topRing.positions[i + 2]);
            colors.push(lightColor[0], lightColor[1], lightColor[2]);
        }

        const topRingInner = createRingVertices(baseRadius * 0.4, segments, 0, Math.PI * 2, lightColor);
        for (let i = 0; i < topRingInner.positions.length; i += 3) {
            positions.push(topRingInner.positions[i], baseHeight, topRingInner.positions[i + 2]);
            colors.push(lightColor[0], lightColor[1], lightColor[2]);
        }

        for (let i = 0; i < segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            const x1 = baseRadius * Math.cos(angle);
            const z1 = baseRadius * Math.sin(angle);
            const x2 = baseRadius * 0.55 * Math.cos(angle);
            const z2 = baseRadius * 0.55 * Math.sin(angle);

            positions.push(x1, 0, z1, x2, baseHeight, z2);
            colors.push(...darkColor, ...lightColor);
        }

        return { positions, colors };
    }

    _createSupportPillars(ringRadius, baseHeight, count, color, topColor) {
        const positions = [];
        const colors = [];

        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const x = ringRadius * Math.cos(angle);
            const z = ringRadius * Math.sin(angle);

            positions.push(x, 0, z);
            positions.push(x * 0.55, -baseHeight, z * 0.55);
            colors.push(...color, ...color);

            positions.push(x * 0.55, -baseHeight, z * 0.55);
            positions.push(x * 0.4, -baseHeight * 1.2, z * 0.4);
            colors.push(...color, ...topColor);
        }

        for (let i = 0; i < count; i++) {
            const angle1 = (i / count) * Math.PI * 2;
            const angle2 = ((i + 0.5) / count) * Math.PI * 2;

            const x1 = ringRadius * 0.7 * Math.cos(angle1);
            const z1 = ringRadius * 0.7 * Math.sin(angle1);
            const x2 = ringRadius * 0.5 * Math.cos(angle2);
            const z2 = ringRadius * 0.5 * Math.sin(angle2);

            positions.push(x1, -baseHeight * 0.5, z1, x2, -baseHeight * 0.8, z2);
            colors.push(...color, ...color);
        }

        return { positions, colors };
    }

    _createDragonDecorations(ringRadius, baseHeight, color) {
        const positions = [];
        const colors = [];
        const segments = 24;

        for (let side = 0; side < 2; side++) {
            const baseAngle = side * Math.PI;
            const startY = -baseHeight * 0.3;
            const endY = ringRadius * 0.3;

            for (let i = 0; i < segments; i++) {
                const t = i / segments;
                const y = startY + (endY - startY) * t;
                const angleOffset = Math.sin(t * Math.PI * 3) * 0.15;
                const radius = ringRadius * (0.9 - t * 0.2);

                const x1 = radius * Math.cos(baseAngle + angleOffset);
                const z1 = radius * Math.sin(baseAngle + angleOffset);

                const t2 = (i + 1) / segments;
                const y2 = startY + (endY - startY) * t2;
                const angleOffset2 = Math.sin(t2 * Math.PI * 3) * 0.15;
                const radius2 = ringRadius * (0.9 - t2 * 0.2);

                const x2 = radius2 * Math.cos(baseAngle + angleOffset2);
                const z2 = radius2 * Math.sin(baseAngle + angleOffset2);

                positions.push(x1, y, z1, x2, y2, z2);
                colors.push(...color, ...color);
            }
        }

        return { positions, colors };
    }

    _createCenterSphere(radius, segments, color) {
        const positions = [];
        const colors = [];

        for (let lat = 0; lat <= segments; lat++) {
            const latAngle = (lat / segments) * Math.PI;
            const sinLat = Math.sin(latAngle);
            const cosLat = Math.cos(latAngle);

            for (let lon = 0; lon <= segments; lon++) {
                const lonAngle = (lon / segments) * Math.PI * 2;
                const x = radius * sinLat * Math.cos(lonAngle);
                const y = radius * cosLat;
                const z = radius * sinLat * Math.sin(lonAngle);

                positions.push(x, y, z);
                colors.push(...color);
            }
        }

        const linePositions = [];
        const lineColors = [];

        for (let lat = 0; lat < segments; lat++) {
            for (let lon = 0; lon < segments; lon++) {
                const i0 = lat * (segments + 1) + lon;
                const i1 = i0 + 1;
                const i2 = (lat + 1) * (segments + 1) + lon;
                const i3 = i2 + 1;

                linePositions.push(
                    positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2],
                    positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]
                );
                lineColors.push(...color, ...color);

                linePositions.push(
                    positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2],
                    positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]
                );
                lineColors.push(...color, ...color);
            }
        }

        return { positions: linePositions, colors: lineColors };
    }

    createSimplifiedInstrument() {
        const renderer = this.renderer;
        const rings = [];
        const R = 1.4;
        const goldColor = [1.0, 0.82, 0.45];
        const lightGold = [1.0, 0.88, 0.55];
        const bronzeColor = [0.85, 0.65, 0.35];
        const darkBronze = [0.7, 0.5, 0.25];
        const redCopper = [0.9, 0.45, 0.3];

        const equatorOuterRing = createDoubleRing(R * 1.02, R * 1.08, 128, goldColor);
        const equatorOuterBuffer = renderer.createLineBuffer(equatorOuterRing.positions, equatorOuterRing.colors);
        rings.push({ buffer: equatorOuterBuffer, name: '赤道外环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const equatorInnerRing = createRingVertices(R * 0.95, 128, 0, Math.PI * 2, lightGold);
        const equatorInnerBuffer = renderer.createLineBuffer(equatorInnerRing.positions, equatorInnerRing.colors);
        equatorInnerBuffer.type = 'lineLoop';
        rings.push({ buffer: equatorInnerBuffer, name: '赤道内环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const eclipticRing = createTiltedRingVertices(R * 0.98, ECLIPTIC_OBLIQUITY, 'x', 128, [1.0, 0.92, 0.5]);
        const eclipticBuffer = renderer.createLineBuffer(eclipticRing.positions, eclipticRing.colors);
        eclipticBuffer.type = 'lineLoop';
        rings.push({ buffer: eclipticBuffer, name: '黄道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const fourYouOuterRing = createTiltedRingVertices(R * 0.75, Math.PI / 2, 'z', 128, goldColor);
        const fourYouOuterBuffer = renderer.createLineBuffer(fourYouOuterRing.positions, fourYouOuterRing.colors);
        fourYouOuterBuffer.type = 'lineLoop';
        rings.push({ buffer: fourYouOuterBuffer, name: '四游外环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const fourYouInnerRing = createTiltedRingVertices(R * 0.68, Math.PI / 2, 'z', 128, lightGold);
        const fourYouInnerBuffer = renderer.createLineBuffer(fourYouInnerRing.positions, fourYouInnerRing.colors);
        fourYouInnerBuffer.type = 'lineLoop';
        rings.push({ buffer: fourYouInnerBuffer, name: '四游内环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const liYunOuterRing = createTiltedRingVertices(R * 0.9, 0, 'x', 64, goldColor);
        const liYunOuterBuffer = renderer.createLineBuffer(liYunOuterRing.positions, liYunOuterRing.colors);
        liYunOuterBuffer.type = 'lineLoop';
        rings.push({ buffer: liYunOuterBuffer, name: '立运外环', transform: { rotationX: Math.PI / 2, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const liYunInnerRing = createTiltedRingVertices(R * 0.82, 0, 'x', 64, lightGold);
        const liYunInnerBuffer = renderer.createLineBuffer(liYunInnerRing.positions, liYunInnerRing.colors);
        liYunInnerBuffer.type = 'lineLoop';
        rings.push({ buffer: liYunInnerBuffer, name: '立运内环', transform: { rotationX: Math.PI / 2, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const sightTube = this._createSightTube(R * 0.62, 0.03, 20, goldColor);
        const sightTubeBuffer = renderer.createLineBuffer(sightTube.positions, sightTube.colors);
        rings.push({ buffer: sightTubeBuffer, name: '窥衡', transform: { rotationX: 0.4, rotationY: 0.2, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const crossHair = this._createCrossHair(R * 0.04, R * 0.6, goldColor);
        const crossHairBuffer = renderer.createLineBuffer(crossHair.positions, crossHair.colors);
        rings.push({ buffer: crossHairBuffer, name: '窥衡十字丝', transform: { rotationX: 0.4, rotationY: 0.2, scale: [1, 1, 1] }, lineWidth: 0.8 });

        const polePositions = [0, -R * 1.15, 0, 0, R * 1.15, 0];
        const poleColors = [...darkBronze, ...darkBronze];
        const poleBuffer = renderer.createLineBuffer(polePositions, poleColors);
        rings.push({ buffer: poleBuffer, name: '极轴', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 3.0 });

        const degreeMarks = this._createDegreeMarks(R * 1.05, 0, goldColor, darkBronze);
        const degreeBuffer = renderer.createLineBuffer(degreeMarks.positions, degreeMarks.colors);
        rings.push({ buffer: degreeBuffer, name: '赤道刻度', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const eclipticDegreeMarks = this._createDegreeMarks(R * 0.98, ECLIPTIC_OBLIQUITY, [1.0, 0.9, 0.5], darkBronze);
        const eclipticDegreeBuffer = renderer.createLineBuffer(eclipticDegreeMarks.positions, eclipticDegreeMarks.colors);
        rings.push({ buffer: eclipticDegreeBuffer, name: '黄道刻度', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const diagonalSupport = this._createDiagonalSupports(R * 0.95, 6, bronzeColor);
        const diagonalBuffer = renderer.createLineBuffer(diagonalSupport.positions, diagonalSupport.colors);
        rings.push({ buffer: diagonalBuffer, name: '斜撑', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const baseStructure = this._createBaseStructure(R * 1.2, R * 0.4, 12, darkBronze, bronzeColor);
        const baseBuffer = renderer.createLineBuffer(baseStructure.positions, baseStructure.colors);
        rings.push({ buffer: baseBuffer, name: '云架', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const supportPillars = this._createSupportPillars(R * 1.0, R * 0.5, 6, bronzeColor, goldColor);
        const supportBuffer = renderer.createLineBuffer(supportPillars.positions, supportPillars.colors);
        rings.push({ buffer: supportBuffer, name: '支柱', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const centerSphere = this._createCenterSphere(R * 0.06, 12, goldColor);
        const centerSphereBuffer = renderer.createLineBuffer(centerSphere.positions, centerSphere.colors);
        rings.push({ buffer: centerSphereBuffer, name: '中心球', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        this.models.simplified = rings;
        this.modelTransforms.simplified = { rotationX: 0, rotationY: 0, scale: [1, 1, 1] };

        return rings;
    }

    _createDiagonalSupports(radius, count, color) {
        const positions = [];
        const colors = [];

        for (let i = 0; i < count; i++) {
            const angle1 = (i / count) * Math.PI * 2;
            const angle2 = ((i + 0.5) / count) * Math.PI * 2;

            positions.push(radius * Math.cos(angle1), 0, radius * Math.sin(angle1));
            positions.push(radius * 0.55 * Math.cos(angle2), -radius * 0.35, radius * 0.55 * Math.sin(angle2));
            colors.push(...color, ...color);

            positions.push(radius * 0.55 * Math.cos(angle2), -radius * 0.35, radius * 0.55 * Math.sin(angle2));
            positions.push(radius * Math.cos(angle1), -radius * 0.7, radius * Math.sin(angle1));
            colors.push(...color, ...color);

            positions.push(radius * 0.55 * Math.cos(angle2), -radius * 0.35, radius * 0.55 * Math.sin(angle2));
            positions.push(0, -radius * 0.5, 0);
            colors.push(...color, ...color);
        }

        return { positions, colors };
    }

    addModelToScene(modelName, transform = null) {
        const model = this.models[modelName];
        if (!model) return;

        const baseTransform = transform || this.modelTransforms[modelName];

        for (const ring of model) {
            const combinedTransform = {
                rotationX: (baseTransform.rotationX || 0) + (ring.transform.rotationX || 0),
                rotationY: (baseTransform.rotationY || 0) + (ring.transform.rotationY || 0),
                scale: ring.transform.scale || [1, 1, 1]
            };

            if (ring.buffer.type === 'lineLoop' || ring.buffer.type === 'lines') {
                this.renderer.addLineRenderable(ring.buffer, combinedTransform, ring.lineWidth || 2.0);
            } else {
                this.renderer.addRenderable(ring.buffer, combinedTransform);
            }
        }
    }

    loadGLTF(url) {
        return new Promise((resolve, reject) => {
            console.log('GLTF loading - using procedural models as fallback');
            resolve(null);
        });
    }

    loadOBJ(url) {
        return new Promise((resolve, reject) => {
            console.log('OBJ loading - using procedural models as fallback');
            resolve(null);
        });
    }

    getAllModelParts(modelName) {
        return this.models[modelName] || [];
    }

    getModelTransform(modelName) {
        return this.modelTransforms[modelName];
    }

    setModelTransform(modelName, transform) {
        if (this.modelTransforms[modelName]) {
            Object.assign(this.modelTransforms[modelName], transform);
        }
    }
}

export default ModelManager;
