import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import * as THREE from "three";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import RobotAvatar from "./RobotAvatar";

type RobotGesture = "idle" | "namaste" | "hello" | "bye";

type RobotCompanion3DProps = {
  size?: number;
  talking?: boolean;
  gesture?: RobotGesture;
  onActivate?: () => void;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
  idleGesture?: boolean;
  fallbackOrbit?: boolean;
};

function makeRoundedPanel(
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
  radius = 0.07
) {
  const r = Math.min(radius, width * 0.22, height * 0.22);
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 + r, -height / 2);
  shape.lineTo(width / 2 - r, -height / 2);
  shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + r);
  shape.lineTo(width / 2, height / 2 - r);
  shape.quadraticCurveTo(width / 2, height / 2, width / 2 - r, height / 2);
  shape.lineTo(-width / 2 + r, height / 2);
  shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - r);
  shape.lineTo(-width / 2, -height / 2 + r);
  shape.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + r, -height / 2);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    curveSegments: 7,
  });
  geometry.center();
  const panel = new THREE.Mesh(geometry, material);
  panel.castShadow = false;
  panel.receiveShadow = false;
  return panel;
}

function buildRobot() {
  const root = new THREE.Group();
  const robot = new THREE.Group();
  root.add(robot);

  // A friendly, full-body 3D boy mascot for KMT Bazaar.
  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xc98d68,
    roughness: 0.58,
    metalness: 0,
    clearcoat: 0.24,
    clearcoatRoughness: 0.48,
    sheen: 0.2,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(0xf4b18b),
  });
  const skinLight = new THREE.MeshPhysicalMaterial({
    color: 0xe0ad88,
    roughness: 0.54,
    metalness: 0,
    clearcoat: 0.16,
  });
  const hair = new THREE.MeshPhysicalMaterial({
    color: 0x211a18,
    roughness: 0.64,
    metalness: 0.02,
    clearcoat: 0.22,
    clearcoatRoughness: 0.58,
  });
  const hairLight = new THREE.MeshPhysicalMaterial({
    color: 0x493027,
    roughness: 0.6,
    metalness: 0.01,
    clearcoat: 0.24,
  });
  const hairGlint = new THREE.MeshStandardMaterial({
    color: 0x80503a,
    roughness: 0.46,
    metalness: 0.01,
  });
  const eyeWhite = new THREE.MeshPhysicalMaterial({
    color: 0xfffdf8,
    roughness: 0.16,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
  });
  const irisMaterial = new THREE.MeshStandardMaterial({
    color: 0x57331e,
    emissive: 0x120704,
    emissiveIntensity: 0.18,
    roughness: 0.24,
  });
  const pupilMaterial = new THREE.MeshStandardMaterial({ color: 0x100d0b, roughness: 0.18 });
  const browMaterial = new THREE.MeshStandardMaterial({ color: 0x35221b, roughness: 0.8 });
  const cheekMaterial = new THREE.MeshStandardMaterial({
    color: 0xe98983,
    transparent: true,
    opacity: 0.25,
    roughness: 0.8,
  });
  const smileMaterial = new THREE.MeshStandardMaterial({ color: 0x75433b, roughness: 0.62 });
  const lipHighlight = new THREE.MeshStandardMaterial({ color: 0xa85b59, roughness: 0.58 });
  const teethMaterial = new THREE.MeshPhysicalMaterial({ color: 0xfff7e8, roughness: 0.24, clearcoat: 0.5 });
  const fabricHighlight = new THREE.MeshStandardMaterial({ color: 0x229667, roughness: 0.72 });
  const shoeAccent = new THREE.MeshStandardMaterial({ color: 0xeff3ee, roughness: 0.42 });
  const shirt = new THREE.MeshPhysicalMaterial({
    color: 0x11734b,
    roughness: 0.52,
    metalness: 0.03,
    clearcoat: 0.32,
    clearcoatRoughness: 0.42,
  });
  const shirtShadow = new THREE.MeshStandardMaterial({ color: 0x0b5138, roughness: 0.65 });
  const orange = new THREE.MeshPhysicalMaterial({
    color: 0xf47b28,
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.5,
  });
  const white = new THREE.MeshPhysicalMaterial({
    color: 0xf7f7ef,
    roughness: 0.38,
    clearcoat: 0.35,
  });
  const pants = new THREE.MeshStandardMaterial({ color: 0x26374b, roughness: 0.82 });
  const pantsLight = new THREE.MeshStandardMaterial({ color: 0x38506a, roughness: 0.78 });
  const shoe = new THREE.MeshPhysicalMaterial({
    color: 0xf5f5f0,
    roughness: 0.35,
    clearcoat: 0.7,
  });
  const sole = new THREE.MeshStandardMaterial({ color: 0x172b37, roughness: 0.8 });
  const badgeDark = new THREE.MeshStandardMaterial({ color: 0x083d2c, roughness: 0.45 });
  const badgeGlow = new THREE.MeshStandardMaterial({
    color: 0xffa24a,
    emissive: 0xd75a10,
    emissiveIntensity: 0.18,
    metalness: 0.08,
    roughness: 0.36,
  });
  const accentGreen = new THREE.MeshStandardMaterial({
    color: 0x58d69b,
    emissive: 0x0c4a2d,
    emissiveIntensity: 0.18,
    roughness: 0.35,
  });
  const materials: THREE.Material[] = [
    skin, skinLight, hair, hairLight, hairGlint, eyeWhite, irisMaterial, pupilMaterial,
    browMaterial, cheekMaterial, smileMaterial, lipHighlight, teethMaterial, fabricHighlight,
    shoeAccent, shirt, shirtShadow, orange, white, pants, pantsLight, shoe, sole,
    badgeDark, badgeGlow, accentGreen,
  ];

  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number
  ) => {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x, y, z);
    item.castShadow = false;
    item.receiveShadow = false;
    parent.add(item);
    return item;
  };

  const capsule = (
    parent: THREE.Object3D,
    material: THREE.Material,
    radius: number,
    length: number,
    x: number,
    y: number,
    z: number,
    radialSegments = 18
  ) => add(
    new THREE.CapsuleGeometry(radius, length, 6, radialSegments),
    material,
    parent,
    x,
    y,
    z
  );

  // Sneakers and legs: natural human proportions, no mechanical armour.
  const legPivots: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.145, 0.79, 0);
    robot.add(leg);
    legPivots.push(leg);

    capsule(leg, pants, 0.125, 0.34, 0, -0.21, 0, 20);
    const knee = add(new THREE.SphereGeometry(0.105, 20, 16), pantsLight, leg, 0, -0.34, 0.025);
    knee.scale.set(0.95, 0.5, 0.8);
    const cuff = add(new THREE.CylinderGeometry(0.108, 0.112, 0.09, 20), pantsLight, leg, 0, -0.405, 0);
    cuff.position.z = 0.002;

    const sneaker = add(new THREE.BoxGeometry(0.245, 0.145, 0.36), shoe, leg, 0, -0.48, 0.105);
    sneaker.scale.set(1, 1, 1.04);
    sneaker.rotation.x = -0.035;
    const sneakerSole = add(new THREE.BoxGeometry(0.252, 0.04, 0.37), sole, leg, 0, -0.558, 0.105);
    sneakerSole.rotation.x = -0.035;
    const tongue = makeRoundedPanel(0.12, 0.11, 0.018, shoeAccent, 0.025);
    tongue.position.set(0, -0.402, 0.16);
    tongue.rotation.x = -0.08;
    leg.add(tongue);
    [-0.035, 0, 0.035].forEach((laceY, index) => {
      const laceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.055, -0.39 + laceY, 0.238),
        new THREE.Vector3(0, -0.382 + laceY, 0.25),
        new THREE.Vector3(0.055, -0.39 + laceY, 0.238),
      ]);
      add(new THREE.TubeGeometry(laceCurve, 10, 0.006, 6, false), index === 1 ? orange : shoeAccent, leg, 0, 0, 0);
    });
    const toeAccent = makeRoundedPanel(0.15, 0.055, 0.018, orange, 0.022);
    toeAccent.position.set(0, -0.455, 0.29);
    leg.add(toeAccent);
  });

  // Green KMT polo torso with soft fabric shaping and a clean orange collar.
  const torso = capsule(robot, shirt, 0.285, 0.38, 0, 1.235, 0, 28);
  torso.scale.set(1.04, 1.02, 0.78);
  const lowerHem = add(new THREE.TorusGeometry(0.225, 0.018, 8, 40), shirtShadow, robot, 0, 0.92, 0);
  lowerHem.scale.set(1.12, 1, 0.82);
  lowerHem.rotation.x = Math.PI / 2;

  capsule(robot, skin, 0.105, 0.13, 0, 1.66, 0.005, 20);
  const collar = add(new THREE.TorusGeometry(0.135, 0.035, 10, 36), orange, robot, 0, 1.67, 0);
  collar.rotation.x = Math.PI / 2;

  // Slim centre placket and KMT-inspired badge.
  const placket = makeRoundedPanel(0.035, 0.27, 0.018, shirtShadow, 0.012);
  placket.position.set(0, 1.42, 0.219);
  robot.add(placket);

  // Tiny fabric buttons, a stitched pocket and soft seam lines add a tailored finish.
  [1.49, 1.43, 1.37].forEach((y) => {
    add(new THREE.SphereGeometry(0.012, 12, 10), orange, robot, 0, y, 0.238);
  });
  const pocket = makeRoundedPanel(0.115, 0.12, 0.012, fabricHighlight, 0.018);
  pocket.position.set(-0.16, 1.25, 0.222);
  robot.add(pocket);
  const pocketEdge = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.215, 1.31, 0.235),
    new THREE.Vector3(-0.16, 1.30, 0.237),
    new THREE.Vector3(-0.105, 1.31, 0.235),
  ]);
  add(new THREE.TubeGeometry(pocketEdge, 12, 0.004, 6, false), orange, robot, 0, 0, 0);
  const shoulderSeam = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 1.53, 0.16),
    new THREE.Vector3(-0.1, 1.57, 0.19),
    new THREE.Vector3(0, 1.575, 0.19),
    new THREE.Vector3(0.1, 1.57, 0.19),
    new THREE.Vector3(0.22, 1.53, 0.16),
  ]);
  add(new THREE.TubeGeometry(shoulderSeam, 22, 0.006, 6, false), fabricHighlight, robot, 0, 0, 0);
  const badge = makeRoundedPanel(0.19, 0.145, 0.028, badgeDark, 0.035);
  badge.position.set(0.115, 1.25, 0.224);
  robot.add(badge);
  const badgeFrame = add(new THREE.TorusGeometry(0.047, 0.009, 7, 24), badgeGlow, robot, 0.115, 1.25, 0.25);
  badgeFrame.scale.set(1.18, 1, 0.72);
  const chestCore = add(new THREE.SphereGeometry(0.026, 18, 14), accentGreen, robot, 0.115, 1.25, 0.267);
  // A tiny orange shoulder stripe makes the outfit recognisably KMT without text clutter.
  [-1, 1].forEach((side) => {
    const stripe = makeRoundedPanel(0.075, 0.12, 0.018, orange, 0.018);
    stripe.position.set(side * 0.245, 1.49, 0.075);
    stripe.rotation.z = side * -0.18;
    robot.add(stripe);
  });

  // Full human arms: green short sleeves, exposed forearms and articulated hands.
  const armPivots: THREE.Group[] = [];
  const elbowPivots: THREE.Group[] = [];
  const handPivots: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.335, 1.49, 0);
    robot.add(arm);
    armPivots.push(arm);

    const shoulder = add(new THREE.SphereGeometry(0.135, 24, 18), shirt, arm, 0, -0.02, 0);
    shoulder.scale.set(0.96, 0.94, 0.86);
    const sleeve = capsule(arm, shirt, 0.105, 0.22, 0, -0.145, 0, 20);
    sleeve.rotation.z = side * -0.025;
    const sleeveBand = add(new THREE.TorusGeometry(0.091, 0.012, 8, 24), orange, arm, 0, -0.285, 0);
    sleeveBand.rotation.x = Math.PI / 2;

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.31, 0);
    arm.add(elbow);
    elbowPivots.push(elbow);
    add(new THREE.SphereGeometry(0.078, 18, 14), skin, elbow, 0, 0, 0);

    capsule(elbow, skin, 0.073, 0.22, 0, -0.15, 0.015, 18);
    const wrist = add(new THREE.TorusGeometry(0.067, 0.009, 7, 22), orange, elbow, 0, -0.29, 0.015);
    wrist.rotation.x = Math.PI / 2;

    const hand = new THREE.Group();
    hand.position.set(0, -0.315, 0.025);
    elbow.add(hand);
    handPivots.push(hand);
    const palm = add(new THREE.SphereGeometry(0.073, 20, 16), skin, hand, 0, 0, 0);
    palm.scale.set(0.88, 1.13, 0.65);

    // Four fingers and a thumb give the gesture rig a recognisably human hand.
    [-1.5, -0.5, 0.5, 1.5].forEach((fingerIndex) => {
      const finger = capsule(hand, skinLight, 0.018, 0.064, fingerIndex * 0.027, -0.082, 0.009, 10);
      finger.rotation.z = fingerIndex * -0.045;
    });
    const thumb = capsule(hand, skin, 0.022, 0.055, side * 0.073, -0.005, 0.016, 10);
    thumb.rotation.z = side * -0.72;
  });

  // Friendly boy face, natural dark hair, warm skin, and expressive eyes.
  const head = new THREE.Group();
  head.position.set(0, 2.045, 0);
  robot.add(head);

  const face = add(new THREE.SphereGeometry(0.335, 36, 28), skin, head, 0, -0.025, 0.065);
  face.scale.set(0.94, 1.08, 0.78);

  // Hair cap covers the crown and back of the head, with a soft side-swept fringe.
  const hairCap = add(
    new THREE.SphereGeometry(0.355, 36, 26, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hair,
    head,
    0,
    0.105,
    0.005
  );
  hairCap.scale.set(1.02, 0.93, 0.95);
  const fringeLeft = add(new THREE.SphereGeometry(0.135, 22, 16), hairLight, head, -0.155, 0.13, 0.265);
  fringeLeft.scale.set(1.2, 0.52, 0.42);
  const fringeMiddle = add(new THREE.SphereGeometry(0.135, 22, 16), hair, head, -0.015, 0.19, 0.278);
  fringeMiddle.scale.set(1.1, 0.5, 0.42);
  const fringeRight = add(new THREE.SphereGeometry(0.11, 22, 16), hairLight, head, 0.13, 0.115, 0.265);
  fringeRight.scale.set(1.18, 0.5, 0.42);

  // Layered curved locks catch the key light and make the hairstyle read as soft hair.
  const forelockCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, 0.13, 0.265),
    new THREE.Vector3(-0.16, 0.24, 0.325),
    new THREE.Vector3(-0.04, 0.27, 0.333),
    new THREE.Vector3(0.075, 0.235, 0.325),
    new THREE.Vector3(0.19, 0.13, 0.27),
  ]);
  add(new THREE.TubeGeometry(forelockCurve, 28, 0.032, 10, false), hairLight, head, 0, 0, 0);
  const hairStrandOne = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.21, 0.15, 0.286),
    new THREE.Vector3(-0.13, 0.205, 0.348),
    new THREE.Vector3(-0.02, 0.22, 0.35),
  ]);
  add(new THREE.TubeGeometry(hairStrandOne, 16, 0.006, 6, false), hairGlint, head, 0, 0, 0);
  const hairStrandTwo = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.035, 0.245, 0.342),
    new THREE.Vector3(0.12, 0.205, 0.345),
    new THREE.Vector3(0.21, 0.12, 0.29),
  ]);
  add(new THREE.TubeGeometry(hairStrandTwo, 16, 0.005, 6, false), hairGlint, head, 0, 0, 0);
  const crownCurl = add(new THREE.SphereGeometry(0.105, 22, 16), hair, head, 0.16, 0.255, -0.03);
  crownCurl.scale.set(1.15, 0.68, 0.92);
  const sideLockLeft = add(new THREE.SphereGeometry(0.1, 18, 14), hair, head, -0.295, -0.045, 0.04);
  sideLockLeft.scale.set(0.48, 0.86, 0.54);
  const sideLockRight = add(new THREE.SphereGeometry(0.1, 18, 14), hair, head, 0.295, -0.045, 0.04);
  sideLockRight.scale.set(0.48, 0.86, 0.54);

  // Ears and small inner-ear highlights.
  [-1, 1].forEach((side) => {
    const ear = add(new THREE.SphereGeometry(0.075, 20, 16), skin, head, side * 0.303, -0.04, 0.055);
    ear.scale.set(0.48, 0.78, 0.42);
    const innerEar = add(new THREE.SphereGeometry(0.032, 14, 12), skinLight, head, side * 0.322, -0.04, 0.089);
    innerEar.scale.set(0.42, 0.68, 0.32);
  });

  const eyeWhites: THREE.Mesh[] = [];
  const eyeIrises: THREE.Mesh[] = [];
  const eyePupils: THREE.Mesh[] = [];
  const eyeHighlights: THREE.Mesh[] = [];

  [-1, 1].forEach((side) => {
    const brow = makeRoundedPanel(0.115, 0.022, 0.012, browMaterial, 0.01);
    brow.position.set(side * 0.12, 0.09, 0.345);
    brow.rotation.z = side * 0.08;
    head.add(brow);
    const browArc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.065, 0.091, 0.356),
      new THREE.Vector3(side * 0.12, 0.112, 0.36),
      new THREE.Vector3(side * 0.175, 0.091, 0.352),
    ]);
    add(new THREE.TubeGeometry(browArc, 12, 0.007, 7, false), hairLight, head, 0, 0, 0);

    const whiteEye = add(new THREE.SphereGeometry(0.078, 28, 22), eyeWhite, head, side * 0.12, 0.012, 0.337);
    whiteEye.scale.set(0.94, 1.04, 0.4);
    eyeWhites.push(whiteEye);
    const upperLidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.19, 0.022, 0.354),
      new THREE.Vector3(side * 0.15, 0.064, 0.365),
      new THREE.Vector3(side * 0.105, 0.069, 0.366),
      new THREE.Vector3(side * 0.055, 0.03, 0.356),
    ]);
    add(new THREE.TubeGeometry(upperLidCurve, 16, 0.006, 6, false), skinLight, head, 0, 0, 0);

    const iris = add(new THREE.SphereGeometry(0.038, 20, 16), irisMaterial, head, side * 0.12, 0.008, 0.365);
    iris.scale.set(0.9, 1.03, 0.45);
    eyeIrises.push(iris);

    const pupil = add(new THREE.SphereGeometry(0.018, 16, 12), pupilMaterial, head, side * 0.12, 0.006, 0.381);
    pupil.scale.set(0.86, 0.95, 0.5);
    eyePupils.push(pupil);

    const highlight = add(new THREE.SphereGeometry(0.009, 12, 10), eyeWhite, head, side * 0.134, 0.025, 0.39);
    highlight.scale.set(1, 1, 0.55);
    eyeHighlights.push(highlight);

    const cheek = add(new THREE.SphereGeometry(0.052, 18, 12), cheekMaterial, head, side * 0.198, -0.095, 0.292);
    cheek.scale.set(1.05, 0.48, 0.28);
  });

  const noseBridge = add(new THREE.SphereGeometry(0.044, 20, 16), skin, head, 0, -0.025, 0.345);
  noseBridge.scale.set(0.48, 1.42, 0.55);
  const nose = add(new THREE.SphereGeometry(0.033, 22, 16), skinLight, head, 0, -0.055, 0.382);
  nose.scale.set(0.8, 0.82, 0.74);
  [-1, 1].forEach((side) => {
    const nostril = add(new THREE.SphereGeometry(0.008, 10, 8), smileMaterial, head, side * 0.017, -0.067, 0.403);
    nostril.scale.set(1, 0.7, 0.55);
  });
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.07, -0.145, 0.344),
    new THREE.Vector3(-0.038, -0.17, 0.362),
    new THREE.Vector3(0, -0.176, 0.366),
    new THREE.Vector3(0.038, -0.17, 0.362),
    new THREE.Vector3(0.07, -0.145, 0.344),
  ]);
  const mouth = add(new THREE.TubeGeometry(smileCurve, 18, 0.009, 8, false), smileMaterial, head, 0, 0, 0);
  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.045, -0.181, 0.356),
    new THREE.Vector3(0, -0.194, 0.366),
    new THREE.Vector3(0.045, -0.181, 0.356),
  ]);
  add(new THREE.TubeGeometry(lowerLipCurve, 12, 0.006, 6, false), lipHighlight, head, 0, 0, 0);
  const teeth = add(new THREE.SphereGeometry(0.035, 18, 12), teethMaterial, head, 0, -0.153, 0.353);
  teeth.scale.set(1.32, 0.18, 0.18);

  // Subtle floating KMT halo and floor shadow, rather than a robotic body.
  const floorShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.53, 40),
    new THREE.MeshBasicMaterial({ color: 0x0a241b, transparent: true, opacity: 0.18, depthWrite: false })
  );
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.y = 0.025;
  robot.add(floorShadow);

  const platform = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.012, 7, 52),
    new THREE.MeshStandardMaterial({
      color: 0xf47b28,
      emissive: 0x8b3a0b,
      emissiveIntensity: 0.32,
      metalness: 0.3,
      roughness: 0.42,
    })
  );
  platform.rotation.x = Math.PI / 2;
  platform.position.y = 0.055;
  robot.add(platform);

  root.userData = {
    robot,
    head,
    armPivots,
    elbowPivots,
    handPivots,
    legPivots,
    eyeWhites,
    eyeIrises,
    eyePupils,
    eyeHighlights,
    mouth,
    chestCore,
  };
  return { root, materials };
}

function animateBoyPose(
  state: any,
  elapsed: number,
  greeting: boolean,
  idleGesture: boolean,
  gesture: "idle" | "namaste" | "hello" | "bye",
  talking: boolean,
  targetYaw: number,
  targetPitch: number
) {
  const boy = state.robot as THREE.Group;
  const head = state.head as THREE.Group;
  const arms = state.armPivots as THREE.Group[];
  const elbows = state.elbowPivots as THREE.Group[];
  const hands = state.handPivots as THREE.Group[];
  const legs = state.legPivots as THREE.Group[];

  const wavePhase = elapsed % 9.4;
  const idleWave = idleGesture && wavePhase > 6.3 && wavePhase < 8.1;
  const namaste = gesture === "namaste";
  const waving = gesture === "hello" || gesture === "bye" || greeting || idleWave;

  boy.position.y = Math.sin(elapsed * 2.05) * 0.024 + (greeting ? Math.abs(Math.sin(elapsed * 9)) * 0.018 : 0);
  boy.rotation.y += (targetYaw + Math.sin(elapsed * 0.32) * 0.025 - boy.rotation.y) * 0.075;
  boy.rotation.x += (targetPitch - boy.rotation.x) * 0.12;
  head.rotation.y = Math.sin(elapsed * 0.82) * 0.045;
  head.rotation.x = namaste
    ? -0.14
    : greeting
      ? -0.12 + Math.sin(elapsed * 7) * 0.025
      : Math.sin(elapsed * 1.2) * 0.018;

  // Arm 0 is the boy's left arm; arm 1 is his right arm.
  if (namaste) {
    arms[0].rotation.z = 0.31;
    arms[1].rotation.z = -0.31;
    elbows[0].rotation.z = 1.18;
    elbows[1].rotation.z = -1.18;
    hands[0].rotation.z = 1.62;
    hands[1].rotation.z = -1.62;
    hands[0].rotation.y = -0.28;
    hands[1].rotation.y = 0.28;
    hands[0].rotation.x = -0.08;
    hands[1].rotation.x = -0.08;
  } else if (waving) {
    const speed = gesture === "bye" ? 11.5 : 9.2;
    const amount = gesture === "bye" ? 0.62 : 0.42;
    arms[0].rotation.z = Math.sin(elapsed * 1.7) * 0.018;
    elbows[0].rotation.z = 0.025;
    hands[0].rotation.z = 0;
    arms[1].rotation.z = -2.28;
    elbows[1].rotation.z = -0.24;
    hands[1].rotation.z = Math.sin(elapsed * speed) * amount;
    hands[1].rotation.x = 0.1 + Math.sin(elapsed * speed * 0.5) * 0.12;
    hands[1].rotation.y = Math.sin(elapsed * speed) * 0.16;
  } else {
    arms[0].rotation.z = 0.025 + Math.sin(elapsed * 1.4) * 0.018;
    arms[1].rotation.z = -0.025 - Math.sin(elapsed * 1.4) * 0.018;
    elbows[0].rotation.z = 0.02;
    elbows[1].rotation.z = -0.02;
    hands[0].rotation.set(0, 0, 0);
    hands[1].rotation.set(0, 0, 0);
  }

  if (idleWave && !namaste && gesture === "idle") {
    hands[1].rotation.z = Math.sin(elapsed * 9.5) * 0.34;
  }

  legs[0].rotation.x = Math.sin(elapsed * 1.25) * 0.012;
  legs[1].rotation.x = -Math.sin(elapsed * 1.25) * 0.012;

  const blinkPhase = elapsed % 4.9;
  const blink = blinkPhase > 4.64 && blinkPhase < 4.82
    ? Math.max(0.08, 1 - Math.sin(((blinkPhase - 4.64) / 0.18) * Math.PI) * 0.92)
    : 1;
  (state.eyeWhites as THREE.Mesh[]).forEach((eye) => {
    eye.scale.y = 1.04 * blink;
  });
  (state.eyeIrises as THREE.Mesh[]).forEach((eye) => {
    eye.scale.y = 1.03 * blink;
    (eye.material as THREE.MeshStandardMaterial).emissiveIntensity = talking
      ? 0.3 + Math.sin(elapsed * 8) * 0.04
      : 0.16 + Math.sin(elapsed * 1.5) * 0.025;
  });
  (state.eyePupils as THREE.Mesh[]).forEach((pupil) => {
    pupil.scale.y = 0.95 * blink;
  });
  (state.eyeHighlights as THREE.Mesh[]).forEach((highlight) => {
    highlight.scale.y = blink;
  });

  // A natural, low-amplitude speaking expression and a subtle shirt badge glint.
  (state.mouth as THREE.Mesh).scale.x = talking
    ? 0.9 + Math.abs(Math.sin(elapsed * 10)) * 0.32
    : 1;
  (state.chestCore as THREE.Mesh).rotation.z = Math.sin(elapsed * 0.4) * 0.06;
}

export default function RobotCompanion3D({
  size = 108,
  talking = false,
  gesture = "idle",
  onActivate,
  style,
  interactive = true,
  idleGesture = false,
  fallbackOrbit = true,
}: RobotCompanion3DProps) {
  const hostRef = useRef<any>(null);
  const activateRef = useRef(onActivate);
  const talkingRef = useRef(talking);
  const idleGestureRef = useRef(idleGesture);
  const gestureRef = useRef<RobotGesture>(gesture);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    activateRef.current = onActivate;
  }, [onActivate]);

  useEffect(() => {
    talkingRef.current = talking;
  }, [talking]);

  useEffect(() => {
    idleGestureRef.current = idleGesture;
  }, [idleGesture]);

  useEffect(() => {
    gestureRef.current = gesture;
  }, [gesture]);

  useEffect(() => {
    if (Platform.OS !== "web" || webglFailed) return;

    const host = hostRef.current as HTMLElement | null;
    if (!host || typeof window === "undefined") return;

    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;
    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;

    try {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(29, 1, 0.1, 30);
      camera.position.set(0, 1.25, 5.25);
      camera.lookAt(0, 1.23, 0);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
      // Slightly sharper rendering while keeping the real-time mascot lightweight.
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.28));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.outline = "none";
      renderer.domElement.style.touchAction = "none";
      renderer.domElement.style.pointerEvents = interactive ? "auto" : "none";
      renderer.domElement.style.cursor = "grab";
      renderer.domElement.setAttribute("role", "button");
      renderer.domElement.setAttribute("aria-label", "KMT Bazaar 3D boy assistant. Drag to rotate or tap to open the assistant.");
      renderer.domElement.tabIndex = 0;
      host.appendChild(renderer.domElement);

      scene.add(new THREE.HemisphereLight(0xffe9d2, 0x1d392e, 1.9));
      const keyLight = new THREE.DirectionalLight(0xfff1dc, 3.15);
      keyLight.position.set(-3.2, 4.6, 5.4);
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0xd7fff0, 1.25);
      fillLight.position.set(3.2, 2.1, 3.4);
      scene.add(fillLight);
      const rimLight = new THREE.PointLight(0xffa24a, 1.9, 5.5);
      rimLight.position.set(-2.2, 2.4, -1.2);
      scene.add(rimLight);
      const greenBounce = new THREE.PointLight(0x49cf8b, 0.75, 4.4);
      greenBounce.position.set(1.8, 0.7, 2.1);
      scene.add(greenBounce);

      const built = buildRobot();
      const root = built.root;
      const state = root.userData;
      scene.add(root);

      let targetYaw = -0.14;
      let targetPitch = 0;
      let pointerId: number | null = null;
      let startX = 0;
      let startY = 0;
      let previousX = 0;
      let previousY = 0;
      let moved = 0;
      let greetingUntil = 0;
      let activationTimeout: number | null = null;

      const onPointerDown = (event: PointerEvent) => {
        event.preventDefault();
        event.stopPropagation();
        pointerId = event.pointerId;
        startX = previousX = event.clientX;
        startY = previousY = event.clientY;
        moved = 0;
        renderer!.domElement.style.cursor = "grabbing";
        try { renderer!.domElement.setPointerCapture(event.pointerId); } catch {}
      };

      const onPointerMove = (event: PointerEvent) => {
        if (pointerId !== event.pointerId) return;
        event.preventDefault();
        event.stopPropagation();
        const dx = event.clientX - previousX;
        const dy = event.clientY - previousY;
        moved = Math.max(moved, Math.hypot(event.clientX - startX, event.clientY - startY));
        targetYaw += dx * 0.012;
        targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.008, -0.22, 0.22);
        previousX = event.clientX;
        previousY = event.clientY;
      };

      const onPointerUp = (event: PointerEvent) => {
        if (pointerId !== event.pointerId) return;
        event.preventDefault();
        event.stopPropagation();
        pointerId = null;
        renderer!.domElement.style.cursor = "grab";
        if (moved < 8) {
          greetingUntil = performance.now() + 850;
          if (activationTimeout !== null) window.clearTimeout(activationTimeout);
          activationTimeout = window.setTimeout(() => activateRef.current?.(), 320);
        }
      };

      const onPointerCancel = (event: PointerEvent) => {
        if (pointerId === event.pointerId) pointerId = null;
        renderer!.domElement.style.cursor = "grab";
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          greetingUntil = performance.now() + 850;
          if (activationTimeout !== null) window.clearTimeout(activationTimeout);
          activationTimeout = window.setTimeout(() => activateRef.current?.(), 320);
        } else if (event.key === "ArrowLeft") {
          targetYaw -= 0.22;
        } else if (event.key === "ArrowRight") {
          targetYaw += 0.22;
        }
      };

      const canvas = renderer.domElement;
      if (interactive) {
        canvas.addEventListener("pointerdown", onPointerDown);
        canvas.addEventListener("pointermove", onPointerMove);
        canvas.addEventListener("pointerup", onPointerUp);
        canvas.addEventListener("pointercancel", onPointerCancel);
        canvas.addEventListener("keydown", onKeyDown);
      }

      const resize = () => {
        if (!renderer || disposed) return;
        const width = Math.max(1, host.clientWidth || size);
        const height = Math.max(1, host.clientHeight || size * 1.22);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);
      } else {
        window.addEventListener("resize", resize);
      }
      resize();

      const clock = new THREE.Clock();
      let lastRenderedAt = 0;
      const animate = () => {
        if (disposed || !renderer) return;
        frameId = window.requestAnimationFrame(animate);
        const frameNow = performance.now();
        if (frameNow - lastRenderedAt < 1000 / 60) return;
        lastRenderedAt = frameNow;
        const elapsed = clock.getElapsedTime();
        const greeting = performance.now() < greetingUntil;
        animateBoyPose(
          state,
          elapsed,
          greeting,
          idleGestureRef.current,
          gestureRef.current,
          talkingRef.current,
          targetYaw,
          targetPitch
        );
        renderer.render(scene, camera);
      };
      animate();

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        if (activationTimeout !== null) window.clearTimeout(activationTimeout);
        resizeObserver?.disconnect();
        window.removeEventListener("resize", resize);
        if (interactive) {
          canvas.removeEventListener("pointerdown", onPointerDown);
          canvas.removeEventListener("pointermove", onPointerMove);
          canvas.removeEventListener("pointerup", onPointerUp);
          canvas.removeEventListener("pointercancel", onPointerCancel);
          canvas.removeEventListener("keydown", onKeyDown);
        }
        built.materials.forEach((material) => material.dispose());
        scene.traverse((object) => {
          if (object instanceof THREE.Mesh) object.geometry.dispose();
        });
        renderer?.dispose();
        if (canvas.parentElement === host) host.removeChild(canvas);
      };
    } catch {
      renderer?.dispose();
      setWebglFailed(true);
    }
  }, [size, webglFailed, interactive]);

  if (Platform.OS === "web") {
    if (webglFailed) {
      return (
        <Pressable
          onPress={interactive ? onActivate : undefined}
          accessibilityRole="button"
          accessibilityLabel="Open KMT Bazaar AI assistant"
          testID="login-ai-assistant"
          pointerEvents={interactive ? "auto" : "none"}
          style={[styles.fallback, { width: size, height: size }, style]}
        >
          <RobotAvatar size={Math.round(size * 0.82)} talking={talking} showOrbit={fallbackOrbit} />
        </Pressable>
      );
    }

    return (
      <View
        ref={hostRef}
        testID="login-ai-assistant"
        accessibilityRole="button"
        accessibilityLabel="KMT Bazaar 3D boy assistant. Drag to rotate or tap to open."
        style={[styles.stage, { width: size, height: Math.round(size * 1.22) }, style]}
      />
    );
  }

  return (
    <NativeRobotStage
      size={size}
      talking={talking}
      onActivate={onActivate}
      interactive={interactive}
      idleGesture={idleGesture}
      gesture={gesture}
      style={style}
    />
  );
}


type NativeRobotResources = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  frameId: number;
  built: ReturnType<typeof buildRobot>;
};

type NativeRobotStageProps = {
  size: number;
  talking: boolean;
  onActivate?: () => void;
  interactive: boolean;
  idleGesture: boolean;
  gesture: RobotGesture;
  style?: StyleProp<ViewStyle>;
};

function NativeRobotStage({
  size,
  talking,
  onActivate,
  interactive,
  idleGesture,
  gesture,
  style,
}: NativeRobotStageProps) {
  const [failed, setFailed] = useState(false);
  const resourcesRef = useRef<NativeRobotResources | null>(null);
  const activateRef = useRef(onActivate);
  const talkingRef = useRef(talking);
  const idleGestureRef = useRef(idleGesture);
  const gestureRef = useRef<RobotGesture>(gesture);
  const greetingUntilRef = useRef(0);
  const activationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controlsRef = useRef({
    yaw: -0.14,
    pitch: 0,
    startYaw: -0.14,
    startPitch: 0,
  });

  useEffect(() => {
    activateRef.current = onActivate;
  }, [onActivate]);

  useEffect(() => {
    talkingRef.current = talking;
  }, [talking]);

  useEffect(() => {
    idleGestureRef.current = idleGesture;
  }, [idleGesture]);

  useEffect(() => {
    gestureRef.current = gesture;
  }, [gesture]);

  useEffect(() => () => {
    const resources = resourcesRef.current;
    if (!resources) return;
    cancelAnimationFrame(resources.frameId);
    if (activationTimeoutRef.current) clearTimeout(activationTimeoutRef.current);
    resources.built.materials.forEach((material) => material.dispose());
    resources.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    resources.renderer.dispose();
    resourcesRef.current = null;
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => interactive,
        onMoveShouldSetPanResponder: (_event, gesture) =>
          interactive && (Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3),
        onPanResponderGrant: () => {
          controlsRef.current.startYaw = controlsRef.current.yaw;
          controlsRef.current.startPitch = controlsRef.current.pitch;
        },
        onPanResponderMove: (_event, gesture) => {
          controlsRef.current.yaw = controlsRef.current.startYaw + gesture.dx * 0.012;
          controlsRef.current.pitch = THREE.MathUtils.clamp(
            controlsRef.current.startPitch + gesture.dy * 0.008,
            -0.22,
            0.22
          );
        },
        onPanResponderRelease: (_event, gesture) => {
          if (Math.hypot(gesture.dx, gesture.dy) < 8) {
            greetingUntilRef.current = performance.now() + 850;
            if (activationTimeoutRef.current) clearTimeout(activationTimeoutRef.current);
            activationTimeoutRef.current = setTimeout(() => activateRef.current?.(), 320);
          }
        },
        onPanResponderTerminate: () => undefined,
      }),
    [interactive]
  );

  const onContextCreate = useCallback((gl: ExpoWebGLRenderingContext) => {
    try {
      const width = Math.max(1, gl.drawingBufferWidth || size);
      const height = Math.max(1, gl.drawingBufferHeight || Math.round(size * 1.22));
      // Three.js expects a browser-like canvas; Expo GL supplies the actual native context.
      const nativeCanvas = {
        width,
        height,
        clientWidth: width,
        clientHeight: height,
        style: {},
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        getContext: () => gl,
      };
      const renderer = new THREE.WebGLRenderer({
        canvas: nativeCanvas as unknown as HTMLCanvasElement,
        context: gl as unknown as WebGLRenderingContext,
        antialias: true,
        alpha: true,
      });
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(29, width / height, 0.1, 30);
      camera.position.set(0, 1.25, 5.25);
      camera.lookAt(0, 1.23, 0);
      scene.add(new THREE.HemisphereLight(0xffe9d2, 0x1d392e, 1.9));
      const keyLight = new THREE.DirectionalLight(0xfff1dc, 3.15);
      keyLight.position.set(-3.2, 4.6, 5.4);
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0xd7fff0, 1.25);
      fillLight.position.set(3.2, 2.1, 3.4);
      scene.add(fillLight);
      const rimLight = new THREE.PointLight(0xffa24a, 1.9, 5.5);
      rimLight.position.set(-2.2, 2.4, -1.2);
      scene.add(rimLight);
      const greenBounce = new THREE.PointLight(0x49cf8b, 0.75, 4.4);
      greenBounce.position.set(1.8, 0.7, 2.1);
      scene.add(greenBounce);

      const built = buildRobot();
      scene.add(built.root);
      const state = built.root.userData;
      const clock = new THREE.Clock();
      let lastRenderedAt = 0;

      const animate = () => {
        const current = resourcesRef.current;
        if (!current) return;
        current.frameId = requestAnimationFrame(animate);
        const frameNow = performance.now();
        if (frameNow - lastRenderedAt < 1000 / 60) return;
        lastRenderedAt = frameNow;
        const elapsed = clock.getElapsedTime();
        const greeting = performance.now() < greetingUntilRef.current;
        animateBoyPose(
          state,
          elapsed,
          greeting,
          idleGestureRef.current,
          gestureRef.current,
          talkingRef.current,
          controlsRef.current.yaw,
          controlsRef.current.pitch
        );
        renderer.render(scene, camera);
        gl.endFrameEXP();

      };

      resourcesRef.current = {
        renderer,
        scene,
        frameId: requestAnimationFrame(animate),
        built,
      };
    } catch {
      setFailed(true);
    }
  }, [size]);

  if (failed) {
    return (
      <Pressable
        onPress={interactive ? onActivate : undefined}
        pointerEvents={interactive ? "auto" : "none"}
        accessibilityRole="button"
        accessibilityLabel="Open KMT Bazaar AI assistant"
        style={[styles.fallback, { width: size, height: Math.round(size * 1.22) }, style]}
      >
        <RobotAvatar size={Math.round(size * 0.82)} talking={talking} showOrbit={fallbackOrbit} />
      </Pressable>
    );
  }

  return (
    <View
      {...(interactive ? panResponder.panHandlers : {})}
      pointerEvents={interactive ? "auto" : "none"}
      accessibilityRole="button"
      accessibilityLabel="KMT Bazaar 3D boy assistant. Drag to rotate or tap to open."
      testID="kmt-robot-3d-native"
      style={[styles.stage, { width: size, height: Math.round(size * 1.22) }, style]}
    >
      <GLView
        style={StyleSheet.absoluteFill}
        onContextCreate={onContextCreate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    overflow: "visible",
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
});
