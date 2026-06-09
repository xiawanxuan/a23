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

function createTubularRingVertices(radius, tubeRadius, segments = 64, tubeSegments = 8, color = [1.0, 0.8, 0.5]) {
    const positions = [];
    const colors = [];

    for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        for (let j = 0; j <= tubeSegments; j++) {
            const tubeAngle = (j / tubeSegments) * Math.PI * 2;
            const cosT = Math.cos(tubeAngle);
            const sinT = Math.sin(tubeAngle);

            const x = (radius + tubeRadius * cosT) * cosA;
            const y = tubeRadius * sinT;
            const z = (radius + tubeRadius * cosT) * sinA;

            positions.push(x, y, z);
            colors.push(...color);
        }
    }

    const linePositions = [];
    const lineColors = [];

    for (let i = 0; i < segments; i++) {
        for (let j = 0; j < tubeSegments; j++) {
            const i0 = i * (tubeSegments + 1) + j;
            const i1 = i0 + 1;
            const i2 = (i + 1) * (tubeSegments + 1) + j;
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
        const bronzeColor = [0.85, 0.65, 0.35];
        const darkBronze = [0.7, 0.5, 0.25];

        const outerEquatorRing = createRingVertices(R * 1.15, 128, 0, Math.PI * 2, bronzeColor);
        const outerEquatorBuffer = renderer.createLineBuffer(
            outerEquatorRing.positions,
            outerEquatorRing.colors
        );
        outerEquatorBuffer.type = 'lineLoop';
        rings.push({ buffer: outerEquatorBuffer, name: '外赤道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.5 });

        const innerEquatorRing = createRingVertices(R * 1.05, 128, 0, Math.PI * 2, goldColor);
        const innerEquatorBuffer = renderer.createLineBuffer(
            innerEquatorRing.positions,
            innerEquatorRing.colors
        );
        innerEquatorBuffer.type = 'lineLoop';
        rings.push({ buffer: innerEquatorBuffer, name: '内赤道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const eclipticRing = createTiltedRingVertices(R * 1.0, ECLIPTIC_OBLIQUITY, 'x', 128, [1.0, 0.9, 0.5]);
        const eclipticBuffer = renderer.createLineBuffer(
            eclipticRing.positions,
            eclipticRing.colors
        );
        eclipticBuffer.type = 'lineLoop';
        rings.push({ buffer: eclipticBuffer, name: '黄道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const meridianRing = createTiltedRingVertices(R * 1.1, Math.PI / 2, 'x', 128, goldColor);
        const meridianBuffer = renderer.createLineBuffer(
            meridianRing.positions,
            meridianRing.colors
        );
        meridianBuffer.type = 'lineLoop';
        rings.push({ buffer: meridianBuffer, name: '子午环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.5 });

        const youyouRing = createTiltedRingVertices(R * 1.1, Math.PI / 2, 'z', 128, bronzeColor);
        const youyouBuffer = renderer.createLineBuffer(
            youyouRing.positions,
            youyouRing.colors
        );
        youyouBuffer.type = 'lineLoop';
        rings.push({ buffer: youyouBuffer, name: '卯酉环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const horizonRing = createRingVertices(R * 0.95, 128, 0, Math.PI * 2, darkBronze);
        const horizonBuffer = renderer.createLineBuffer(
            horizonRing.positions,
            horizonRing.colors
        );
        horizonBuffer.type = 'lineLoop';
        rings.push({ buffer: horizonBuffer, name: '地平环', transform: { rotationX: Math.PI / 2 - 0.6, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 3.0 });

        const fourYouRing = createTiltedRingVertices(R * 0.85, Math.PI / 4, 'x', 128, goldColor);
        const fourYouBuffer = renderer.createLineBuffer(
            fourYouRing.positions,
            fourYouRing.colors
        );
        fourYouBuffer.type = 'lineLoop';
        rings.push({ buffer: fourYouBuffer, name: '四游环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const equatorDegreeMarks = this._createDegreeMarks(R * 1.1, 0, goldColor, darkBronze);
        const equatorDegreeBuffer = renderer.createLineBuffer(equatorDegreeMarks.positions, equatorDegreeMarks.colors);
        rings.push({ buffer: equatorDegreeBuffer, name: '赤道刻度', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const eclipticDegreeMarks = this._createDegreeMarks(R * 1.0, ECLIPTIC_OBLIQUITY, [1.0, 0.9, 0.5], darkBronze);
        const eclipticDegreeBuffer = renderer.createLineBuffer(eclipticDegreeMarks.positions, eclipticDegreeMarks.colors);
        rings.push({ buffer: eclipticDegreeBuffer, name: '黄道刻度', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const sightTube = this._createSightTube(R * 0.85, 0.04, 24, goldColor);
        const sightTubeBuffer = renderer.createLineBuffer(sightTube.positions, sightTube.colors);
        rings.push({ buffer: sightTubeBuffer, name: '窥管', transform: { rotationX: 0.5, rotationY: 0.3, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const polePositions = [0, -R * 1.2, 0, 0, R * 1.2, 0];
        const poleColors = [...darkBronze, ...darkBronze];
        const poleBuffer = renderer.createLineBuffer(polePositions, poleColors);
        rings.push({ buffer: poleBuffer, name: '极轴', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 3.0 });

        const baseStructure = this._createBaseStructure(R * 1.25, R * 0.3, 8, darkBronze, bronzeColor);
        const baseBuffer = renderer.createLineBuffer(baseStructure.positions, baseStructure.colors);
        rings.push({ buffer: baseBuffer, name: '基座', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const supportPillars = this._createSupportPillars(R * 1.05, R * 0.4, 4, bronzeColor);
        const supportBuffer = renderer.createLineBuffer(supportPillars.positions, supportPillars.colors);
        rings.push({ buffer: supportBuffer, name: '支柱', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const crossRing = createTiltedRingVertices(R * 0.7, 0, 'x', 64, goldColor);
        const crossRingBuffer = renderer.createLineBuffer(
            crossRing.positions,
            crossRing.colors
        );
        crossRingBuffer.type = 'lineLoop';
        rings.push({ buffer: crossRingBuffer, name: '十字环', transform: { rotationX: 0, rotationY: Math.PI / 4, scale: [1, 1, 1] }, lineWidth: 1.0 });

        this.models.armillary = rings;
        this.modelTransforms.armillary = { rotationX: 0, rotationY: 0, scale: [1, 1, 1] };

        return rings;
    }

    _createDegreeMarks(radius, tiltAngle, majorColor, minorColor) {
        const positions = [];
        const colors = [];
        const cosTilt = Math.cos(tiltAngle);
        const sinTilt = Math.sin(tiltAngle);

        for (let deg = 0; deg < 360; deg += 1) {
            const angle = deg * DEG2RAD;
            const isMajor = deg % 30 === 0;
            const isMedium = deg % 10 === 0;
            const innerR = isMajor ? radius * 0.90 : isMedium ? radius * 0.94 : radius * 0.97;
            const outerR = radius;

            let x1 = innerR * Math.cos(angle);
            let y1 = 0;
            let z1 = innerR * Math.sin(angle);

            let x2 = outerR * Math.cos(angle);
            let y2 = 0;
            let z2 = outerR * Math.sin(angle);

            const newY1 = y1 * cosTilt - z1 * sinTilt;
            const newZ1 = y1 * sinTilt + z1 * cosTilt;
            y1 = newY1;
            z1 = newZ1;

            const newY2 = y2 * cosTilt - z2 * sinTilt;
            const newZ2 = y2 * sinTilt + z2 * cosTilt;
            y2 = newY2;
            z2 = newZ2;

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

        return { positions, colors };
    }

    _createBaseStructure(baseRadius, baseHeight, segments, darkColor, lightColor) {
        const positions = [];
        const colors = [];

        const bottomRing = createRingVertices(baseRadius, segments, 0, Math.PI * 2, darkColor);
        positions.push(...bottomRing.positions);
        colors.push(...bottomRing.colors);

        const topRing = createRingVertices(baseRadius * 0.5, segments, 0, Math.PI * 2, lightColor);
        for (let i = 0; i < topRing.positions.length; i += 3) {
            positions.push(topRing.positions[i], baseHeight, topRing.positions[i + 2]);
            colors.push(lightColor[0], lightColor[1], lightColor[2]);
        }

        for (let i = 0; i < segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            const x = baseRadius * Math.cos(angle);
            const z = baseRadius * Math.sin(angle);
            positions.push(x, 0, z);
            positions.push(baseRadius * 0.5 * Math.cos(angle), baseHeight, baseRadius * 0.5 * Math.sin(angle));
            colors.push(...darkColor, ...lightColor);
        }

        return { positions, colors };
    }

    _createSupportPillars(ringRadius, baseHeight, count, color) {
        const positions = [];
        const colors = [];

        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const x = ringRadius * Math.cos(angle);
            const z = ringRadius * Math.sin(angle);

            positions.push(x, 0, z);
            positions.push(x * 0.5, -baseHeight, z * 0.5);
            colors.push(...color, ...color);
        }

        return { positions, colors };
    }

    createSimplifiedInstrument() {
        const renderer = this.renderer;
        const rings = [];
        const R = 1.4;
        const goldColor = [1.0, 0.82, 0.45];
        const bronzeColor = [0.85, 0.65, 0.35];
        const darkBronze = [0.7, 0.5, 0.25];

        const equatorRing = createRingVertices(R, 128, 0, Math.PI * 2, goldColor);
        const equatorBuffer = renderer.createLineBuffer(
            equatorRing.positions,
            equatorRing.colors
        );
        equatorBuffer.type = 'lineLoop';
        rings.push({ buffer: equatorBuffer, name: '赤道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.5 });

        const eclipticRing = createTiltedRingVertices(R * 0.95, ECLIPTIC_OBLIQUITY, 'x', 128, [1.0, 0.9, 0.5]);
        const eclipticBuffer = renderer.createLineBuffer(
            eclipticRing.positions,
            eclipticRing.colors
        );
        eclipticBuffer.type = 'lineLoop';
        rings.push({ buffer: eclipticBuffer, name: '黄道环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const fourYouRing = createTiltedRingVertices(R * 0.7, Math.PI / 2, 'z', 128, bronzeColor);
        const fourYouBuffer = renderer.createLineBuffer(
            fourYouRing.positions,
            fourYouRing.colors
        );
        fourYouBuffer.type = 'lineLoop';
        rings.push({ buffer: fourYouBuffer, name: '四游环', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const liYunRing = createTiltedRingVertices(R * 0.85, 0, 'x', 64, goldColor);
        const liYunBuffer = renderer.createLineBuffer(
            liYunRing.positions,
            liYunRing.colors
        );
        liYunBuffer.type = 'lineLoop';
        rings.push({ buffer: liYunBuffer, name: '立运环', transform: { rotationX: Math.PI / 2, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const sightTube = this._createSightTube(R * 0.65, 0.035, 20, goldColor);
        const sightTubeBuffer = renderer.createLineBuffer(sightTube.positions, sightTube.colors);
        rings.push({ buffer: sightTubeBuffer, name: '窥衡', transform: { rotationX: 0.4, rotationY: 0.2, scale: [1, 1, 1] }, lineWidth: 1.5 });

        const polePositions = [0, -R * 1.1, 0, 0, R * 1.1, 0];
        const poleColors = [...darkBronze, ...darkBronze];
        const poleBuffer = renderer.createLineBuffer(polePositions, poleColors);
        rings.push({ buffer: poleBuffer, name: '极轴', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 3.0 });

        const baseStructure = this._createBaseStructure(R * 1.15, R * 0.35, 8, darkBronze, bronzeColor);
        const baseBuffer = renderer.createLineBuffer(baseStructure.positions, baseStructure.colors);
        rings.push({ buffer: baseBuffer, name: '云架', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 2.0 });

        const degreeMarks = this._createDegreeMarks(R, 0, goldColor, darkBronze);
        const degreeBuffer = renderer.createLineBuffer(degreeMarks.positions, degreeMarks.colors);
        rings.push({ buffer: degreeBuffer, name: '刻度', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.0 });

        const diagonalSupport = this._createDiagonalSupports(R * 0.9, 4, bronzeColor);
        const diagonalBuffer = renderer.createLineBuffer(diagonalSupport.positions, diagonalSupport.colors);
        rings.push({ buffer: diagonalBuffer, name: '斜撑', transform: { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, lineWidth: 1.5 });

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
            positions.push(radius * 0.5 * Math.cos(angle2), -radius * 0.3, radius * 0.5 * Math.sin(angle2));
            colors.push(...color, ...color);

            positions.push(radius * 0.5 * Math.cos(angle2), -radius * 0.3, radius * 0.5 * Math.sin(angle2));
            positions.push(radius * Math.cos(angle1), -radius * 0.6, radius * Math.sin(angle1));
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
            console.log('GLTF loading not fully implemented, using procedural models instead');
            resolve(null);
        });
    }

    loadOBJ(url) {
        return new Promise((resolve, reject) => {
            console.log('OBJ loading not fully implemented, using procedural models instead');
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
