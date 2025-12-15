export type SoundType = 'shoot_rifle' | 'shoot_shotgun' | 'reload' | 'hit' | 'enemy_death' | 
                        'player_hurt' | 'enemy_attack' | 'jump' | 'wave_start' | 'game_over' |
                        'menu_click' | 'empty_clip' | 'sword_swing' | 'sword_hit' | 'dash' | 'double_jump' |
                        'sword_draw' | 'sword_shing' | 'mag_drop' | 'mag_insert' | 'bolt_snap' | 'shotgun_shell_insert' |
                        'water_drip' | 'creature_hiss' | 'footstep_cave' | 'ambient_wind' | 'pistol_shot';

interface SoundConfig {
  frequency?: number;
  duration: number;
  type: OscillatorType | 'noise';
  attack?: number;
  decay?: number;
  volume?: number;
  frequencyEnd?: number;
}

export class AudioManager {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume: number = 0.7;
  private muted: boolean = false;
  private soundConfigs: Map<SoundType, SoundConfig>;
  private initialized: boolean = false;

  constructor() {
    this.soundConfigs = new Map([
      ['shoot_rifle', { frequency: 150, duration: 0.1, type: 'square', attack: 0.01, decay: 0.09, frequencyEnd: 80 }],
      ['shoot_shotgun', { frequency: 80, duration: 0.15, type: 'sawtooth', attack: 0.01, decay: 0.14, volume: 0.8 }],
      ['reload', { frequency: 800, duration: 0.3, type: 'sine', attack: 0.05, decay: 0.25, frequencyEnd: 400 }],
      ['hit', { frequency: 1200, duration: 0.05, type: 'square', attack: 0.01, decay: 0.04 }],
      ['enemy_death', { frequency: 200, duration: 0.3, type: 'sawtooth', attack: 0.01, decay: 0.29, frequencyEnd: 50 }],
      ['player_hurt', { frequency: 300, duration: 0.2, type: 'sawtooth', attack: 0.01, decay: 0.19, frequencyEnd: 100 }],
      ['enemy_attack', { frequency: 100, duration: 0.15, type: 'square', attack: 0.02, decay: 0.13 }],
      ['jump', { frequency: 400, duration: 0.1, type: 'sine', attack: 0.01, decay: 0.09, frequencyEnd: 600 }],
      ['wave_start', { frequency: 440, duration: 0.5, type: 'sine', attack: 0.05, decay: 0.45, frequencyEnd: 880 }],
      ['game_over', { frequency: 440, duration: 0.8, type: 'sawtooth', attack: 0.1, decay: 0.7, frequencyEnd: 110 }],
      ['menu_click', { frequency: 600, duration: 0.05, type: 'sine', attack: 0.01, decay: 0.04 }],
      ['empty_clip', { frequency: 200, duration: 0.08, type: 'triangle', attack: 0.01, decay: 0.07 }],
      ['sword_swing', { frequency: 800, duration: 0.15, type: 'sawtooth', attack: 0.01, decay: 0.14, frequencyEnd: 200, volume: 0.6 }],
      ['sword_hit', { frequency: 1500, duration: 0.08, type: 'square', attack: 0.01, decay: 0.07, frequencyEnd: 600, volume: 0.7 }],
      ['sword_draw', { frequency: 600, duration: 0.4, type: 'sawtooth', attack: 0.05, decay: 0.35, frequencyEnd: 300, volume: 0.5 }],
      ['sword_shing', { frequency: 2000, duration: 0.15, type: 'sine', attack: 0.01, decay: 0.14, frequencyEnd: 1200, volume: 0.6 }],
      ['mag_drop', { frequency: 300, duration: 0.2, type: 'square', attack: 0.01, decay: 0.19, frequencyEnd: 150, volume: 0.4 }],
      ['mag_insert', { frequency: 800, duration: 0.15, type: 'square', attack: 0.02, decay: 0.13, frequencyEnd: 1000, volume: 0.5 }],
      ['bolt_snap', { frequency: 1200, duration: 0.08, type: 'square', attack: 0.01, decay: 0.07, frequencyEnd: 800, volume: 0.6 }],
      ['shotgun_shell_insert', { frequency: 600, duration: 0.1, type: 'square', attack: 0.01, decay: 0.09, frequencyEnd: 800, volume: 0.5 }],
      ['dash', { frequency: 300, duration: 0.12, type: 'sine', attack: 0.01, decay: 0.11, frequencyEnd: 800, volume: 0.4 }],
      ['double_jump', { frequency: 500, duration: 0.15, type: 'sine', attack: 0.02, decay: 0.13, frequencyEnd: 900, volume: 0.5 }],
      // Cave ambient sounds
      ['water_drip', { frequency: 2000, duration: 0.08, type: 'sine', attack: 0.01, decay: 0.07, frequencyEnd: 800, volume: 0.2 }],
      ['creature_hiss', { frequency: 200, duration: 0.4, type: 'sawtooth', attack: 0.05, decay: 0.35, frequencyEnd: 100, volume: 0.4 }],
      ['footstep_cave', { frequency: 100, duration: 0.1, type: 'triangle', attack: 0.01, decay: 0.09, frequencyEnd: 50, volume: 0.3 }],
      ['ambient_wind', { frequency: 80, duration: 2.0, type: 'sine', attack: 0.5, decay: 1.5, frequencyEnd: 60, volume: 0.1 }],
      ['pistol_shot', { frequency: 200, duration: 0.12, type: 'square', attack: 0.01, decay: 0.11, frequencyEnd: 100, volume: 0.7 }]
    ]);
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    
    try {
      this.audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      this.masterGain = this.audioContext.createGain();
      this.masterGain.connect(this.audioContext.destination);
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.initialized = true;
    } catch (e) {
      console.warn('Failed to initialize audio:', e);
    }
  }

  async ensureContext(): Promise<void> {
    if (!this.audioContext) {
      await this.initialize();
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  play(sound: SoundType): void {
    if (!this.audioContext || !this.masterGain || this.muted) return;
    
    const config = this.soundConfigs.get(sound);
    if (!config) return;

    try {
      if (config.type === 'noise') {
        this.playNoise(config);
      } else {
        this.playTone(config);
      }
    } catch (e) {
      console.warn('Error playing sound:', e);
    }
  }

  private playTone(config: SoundConfig): void {
    if (!this.audioContext || !this.masterGain) return;

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();
    
    oscillator.type = config.type as OscillatorType;
    oscillator.frequency.setValueAtTime(config.frequency || 440, this.audioContext.currentTime);
    
    if (config.frequencyEnd !== undefined) {
      oscillator.frequency.exponentialRampToValueAtTime(
        config.frequencyEnd,
        this.audioContext.currentTime + config.duration
      );
    }
    
    const volume = (config.volume || 0.5) * this.volume;
    const attack = config.attack || 0.01;
    const decay = config.decay || config.duration - attack;
    
    gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(volume, this.audioContext.currentTime + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + attack + decay);
    
    oscillator.connect(gainNode);
    gainNode.connect(this.masterGain);
    
    oscillator.start(this.audioContext.currentTime);
    oscillator.stop(this.audioContext.currentTime + config.duration);
  }

  private playNoise(config: SoundConfig): void {
    if (!this.audioContext || !this.masterGain) return;

    const bufferSize = this.audioContext.sampleRate * config.duration;
    const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const source = this.audioContext.createBufferSource();
    const gainNode = this.audioContext.createGain();
    
    source.buffer = buffer;
    
    const volume = (config.volume || 0.3) * this.volume;
    const attack = config.attack || 0.01;
    const decay = config.decay || config.duration - attack;
    
    gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(volume, this.audioContext.currentTime + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + attack + decay);
    
    source.connect(gainNode);
    gainNode.connect(this.masterGain);
    
    source.start(this.audioContext.currentTime);
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && !this.muted) {
      this.masterGain.gain.value = this.volume;
    }
  }

  getVolume(): number {
    return this.volume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.value = muted ? 0 : this.volume;
    }
  }

  toggleMute(): void {
    this.setMuted(!this.muted);
  }

  isMuted(): boolean {
    return this.muted;
  }

  destroy(): void {
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.masterGain = null;
    this.initialized = false;
  }
}

