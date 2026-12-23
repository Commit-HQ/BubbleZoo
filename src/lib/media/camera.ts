// The camera that looks at the sheets children show. Browser-only.

/** Why the camera can't be used: not allowed, not there, in use by another app, or not in this browser. */
export type CameraProblem = 'denied' | 'missing' | 'busy' | 'unsupported';

export class CameraError extends Error {
	constructor(readonly problem: CameraProblem) {
		super(`Camera ${problem}`);
	}
}

/** A camera the device has, as the settings list it. The label is empty until the camera has been allowed. */
export type Camera = { id: string; label: string };

/** How long a picture is asked for, in pixels. */
const LONG = 1920;

/**
 * Opens the camera a grown-up chose, else the one that faces the room: a smart board's or a laptop's webcam, or
 * a tablet's front camera, which looks at the child holding the sheet up. It asks for a big picture, since a sheet
 * held a step away from the board fills only part of it and its markers must stay sharp. A chosen camera that's
 * gone, unplugged since, gives way to the default one.
 */
export async function openCamera(device?: string): Promise<MediaStream> {
	if (!navigator.mediaDevices?.getUserMedia) throw new CameraError('unsupported');
	const picture: MediaTrackConstraints = {
		width: { ideal: LONG },
		height: { ideal: (LONG * 9) / 16 },
		frameRate: { ideal: 30 }
	};
	try {
		if (device) {
			try {
				return await navigator.mediaDevices.getUserMedia({
					video: { ...picture, deviceId: { exact: device } }
				});
			} catch (error) {
				if (problemOf(error) !== 'missing') throw error;
			}
		}
		return await navigator.mediaDevices.getUserMedia({
			video: { ...picture, facingMode: { ideal: 'user' } }
		});
	} catch (error) {
		throw new CameraError(problemOf(error));
	}
}

/** Why a camera couldn't be opened, from the browser's error. */
function problemOf(error: unknown): CameraProblem {
	switch (error instanceof DOMException ? error.name : '') {
		case 'NotAllowedError':
		case 'SecurityError':
			return 'denied';
		case 'NotFoundError':
		case 'OverconstrainedError':
			return 'missing';
		case 'NotReadableError':
		case 'AbortError':
			return 'busy';
		default:
			return 'unsupported';
	}
}

export function closeCamera(stream: MediaStream | undefined) {
	for (const track of stream?.getTracks() ?? []) track.stop();
}

/** The cameras the device has. Browsers list them only once a camera has been allowed. */
export async function listCameras(): Promise<Camera[]> {
	try {
		const devices = await navigator.mediaDevices.enumerateDevices();
		return devices
			.filter((device) => device.kind === 'videoinput' && device.deviceId)
			.map((device) => ({ id: device.deviceId, label: device.label }));
	} catch {
		return [];
	}
}

/** The camera a stream comes from, to tell which of the listed cameras is on. */
export function cameraOf(stream: MediaStream) {
	return stream.getVideoTracks()[0]?.getSettings().deviceId;
}

/**
 * Whether a camera looks at the person in front of it, whose picture shows as in a mirror. A computer's or a
 * board's webcam often doesn't say which way it faces; it faces whoever is in front of it.
 */
export function facesUser(stream: MediaStream) {
	const facing = stream.getVideoTracks()[0]?.getSettings().facingMode;
	return facing ? facing === 'user' : true;
}
