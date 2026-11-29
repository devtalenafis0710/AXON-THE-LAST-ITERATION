import type {
  AudioBackendBufferLike,
  AudioBackendBufferSourceLike,
  AudioBackendContextLike,
  AudioBackendGainNodeLike,
  AudioBackendNodeLike,
} from '../src/audio/AudioTypes';

export class MockAudioParam {
  public value = 0;
  public setValueAtTime(v: number) {
    this.value = v;
  }
  public setTargetAtTime(v: number) {
    this.value = v;
  }
  public linearRampToValueAtTime(v: number) {
    this.value = v;
  }
}

export class MockAudioNode implements AudioBackendNodeLike {
  public connections: AudioBackendNodeLike[] = [];
  public disconnected = false;
  public connect(dest: AudioBackendNodeLike) {
    this.connections.push(dest);
    return dest;
  }
  public disconnect() {
    this.disconnected = true;
    this.connections = [];
  }
}

export class MockGainNode extends MockAudioNode implements AudioBackendGainNodeLike {
  public readonly gain = new MockAudioParam();
}

export class MockBiquadFilter extends MockAudioNode {
  public type: BiquadFilterType = 'lowpass';
  public readonly frequency = new MockAudioParam();
  public readonly Q = new MockAudioParam();
}

export class MockCompressor extends MockAudioNode {
  public readonly threshold = new MockAudioParam();
  public readonly knee = new MockAudioParam();
  public readonly ratio = new MockAudioParam();
  public readonly attack = new MockAudioParam();
  public readonly release = new MockAudioParam();
}

export class MockPanner extends MockAudioNode {
  public panningModel: PanningModelType = 'HRTF';
  public distanceModel: DistanceModelType = 'inverse';
  public refDistance = 1;
  public maxDistance = 50;
  public rolloffFactor = 1;
  public readonly positionX = new MockAudioParam();
  public readonly positionY = new MockAudioParam();
  public readonly positionZ = new MockAudioParam();
  public setPosition(x: number, y: number, z: number) {
    this.positionX.value = x;
    this.positionY.value = y;
    this.positionZ.value = z;
  }
}

export class MockBufferSource extends MockAudioNode implements AudioBackendBufferSourceLike {
  public buffer: AudioBackendBufferLike | null = null;
  public loop = false;
  public readonly playbackRate = new MockAudioParam();
  public onended: (() => void) | null = null;
  public started = false;
  public stopped = false;

  public start() {
    if (this.started) {
      throw new Error('Cannot reuse single-use AudioBufferSourceNode!');
    }
    this.started = true;
  }

  public stop() {
    this.stopped = true;
  }

  public simulateEnded() {
    this.onended?.();
  }
}

export class MockAudioContext implements AudioBackendContextLike {
  public state: AudioContextState = 'suspended';
  public currentTime = 0;
  public readonly sampleRate = 44100;
  public readonly destination = new MockAudioNode();
  public readonly listener = {
    positionX: new MockAudioParam(),
    positionY: new MockAudioParam(),
    positionZ: new MockAudioParam(),
    forwardX: new MockAudioParam(),
    forwardY: new MockAudioParam(),
    forwardZ: new MockAudioParam(),
    upX: new MockAudioParam(),
    upY: new MockAudioParam(),
    upZ: new MockAudioParam(),
  };

  public readonly createdSources: MockBufferSource[] = [];
  public resumeCount = 0;
  public suspendCount = 0;
  public closeCount = 0;

  public async resume() {
    this.resumeCount += 1;
    this.state = 'running';
  }
  public async suspend() {
    this.suspendCount += 1;
    this.state = 'suspended';
  }
  public async close() {
    this.closeCount += 1;
    this.state = 'closed';
  }
  public createGain() {
    return new MockGainNode();
  }
  public createBiquadFilter() {
    return new MockBiquadFilter();
  }
  public createDynamicsCompressor() {
    return new MockCompressor();
  }
  public createPanner() {
    return new MockPanner();
  }
  public createBuffer(channels: number, length: number, sampleRate: number): AudioBackendBufferLike {
    const channelArrays = Array.from({ length: channels }, () => new Float32Array(length));
    return {
      sampleRate,
      length,
      numberOfChannels: channels,
      getChannelData: (c: number) => channelArrays[c]!,
    };
  }
  public createBufferSource() {
    const src = new MockBufferSource();
    this.createdSources.push(src);
    return src;
  }
}
