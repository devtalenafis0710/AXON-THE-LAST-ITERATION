import {
  clampTouchControlTransform,
  cloneOrientationLayout,
  cloneTouchLayoutProfile,
  createDefaultOrientationLayout,
  DEFAULT_TOUCH_LAYOUT_PROFILE,
  getEffectiveControlSizePx,
  resolveTouchOrientation,
  setOrientationHandedness,
  TOUCH_CONTROL_DESCRIPTORS,
  TOUCH_DESCRIPTOR_BY_ID,
  type TouchControlLayoutItem,
  type TouchCustomizableId,
  type TouchHandedness,
  type TouchLayoutProfile,
  type TouchOrientation,
  type TouchOrientationLayout,
  type TouchSecondaryActionId,
} from '../../player/input/TouchLayoutConfig';

export interface TouchLayoutEditorDom {
  readonly modal: HTMLElement;
  readonly canvasStage: HTMLElement;
  readonly orientationBtns: readonly HTMLButtonElement[];
  readonly handednessBtns: readonly HTMLButtonElement[];
  readonly selectedLabel: HTMLElement;
  readonly scaleSlider: HTMLInputElement;
  readonly scaleValue: HTMLElement;
  readonly opacitySlider: HTMLInputElement;
  readonly opacityValue: HTMLElement;
  readonly visibleToggle: HTMLInputElement;
  readonly trayHealToggle: HTMLInputElement;
  readonly trayReloadToggle: HTMLInputElement;
  readonly traySwapToggle: HTMLInputElement;
  readonly resetBtn: HTMLButtonElement;
  readonly cancelBtn: HTMLButtonElement;
  readonly saveBtn: HTMLButtonElement;
}

export interface TouchLayoutEditorCallbacks {
  readonly onSave: (profile: TouchLayoutProfile) => void;
  readonly onCancel?: () => void;
  readonly onUiClickSound?: () => void;
}

const SECONDARY_LABELS: Readonly<Record<TouchSecondaryActionId, string>> = {
  HEAL: 'Heal',
  RELOAD: 'Reload',
  WEAPON_CYCLE: 'Swap Weapon',
};

/**
 * Interactive visual mobile/tablet touch control layout editor supporting separate
 * portrait/landscape profiles, drag repositioning with HUD/subtitle/safe-area boundary
 * clamping, resizing, opacity adjustment, left/right handedness mirroring, and secondary tray customization.
 * Operates strictly in modal editing state so zero gameplay actions fire while editing.
 */
export class TouchLayoutEditor {
  private readonly dom: TouchLayoutEditorDom;
  private readonly callbacks: TouchLayoutEditorCallbacks;
  private readonly unbinders: Array<() => void> = [];
  private readonly itemNodes = new Map<TouchCustomizableId, HTMLElement>();

  private draft: TouchLayoutProfile = cloneTouchLayoutProfile(DEFAULT_TOUCH_LAYOUT_PROFILE);
  private orientation: TouchOrientation = 'LANDSCAPE';
  private selectedId: TouchCustomizableId = 'PRIMARY_FIRE';
  private isOpenFlag = false;
  private draggingPointerId: number | null = null;
  private dragControlId: TouchCustomizableId | null = null;

  constructor(dom: TouchLayoutEditorDom, callbacks: TouchLayoutEditorCallbacks) {
    this.dom = dom;
    this.callbacks = callbacks;
    this.buildStageTokens();
    this.bindEvents();
  }

  get isOpen(): boolean {
    return this.isOpenFlag;
  }

  get activeOrientation(): TouchOrientation {
    return this.orientation;
  }

  get selectedControl(): TouchCustomizableId {
    return this.selectedId;
  }

  getDraftProfile(): TouchLayoutProfile {
    return cloneTouchLayoutProfile(this.draft);
  }

  open(
    currentProfile: TouchLayoutProfile,
    initialOrientation: TouchOrientation = typeof window !== 'undefined'
      ? resolveTouchOrientation(window.innerWidth, window.innerHeight)
      : 'LANDSCAPE',
  ): void {
    this.draft = cloneTouchLayoutProfile(currentProfile);
    this.orientation = initialOrientation;
    this.selectedId = 'PRIMARY_FIRE';
    this.draggingPointerId = null;
    this.dragControlId = null;
    this.isOpenFlag = true;
    this.dom.modal.classList.remove('hidden');
    this.render();
  }

  close(): void {
    this.isOpenFlag = false;
    this.draggingPointerId = null;
    this.dragControlId = null;
    this.dom.modal.classList.add('hidden');
  }

  setOrientation(next: TouchOrientation): void {
    this.orientation = next;
    this.draggingPointerId = null;
    this.dragControlId = null;
    this.render();
  }

  setHandedness(handedness: TouchHandedness): void {
    const cur = this.getActiveLayout();
    const { width, height } = this.getLogicalViewportSize();
    const mirrored = setOrientationHandedness(cur, this.orientation, handedness, width, height);
    this.setActiveLayout(mirrored);
    this.render();
  }

  selectControl(id: TouchCustomizableId): void {
    this.selectedId = id;
    this.renderSelectionControls();
    this.renderStagePositions();
  }

  /** Reposition a touch control cleanly within safe areas, HUD boundaries, and sibling controls. */
  setControlNormalizedPosition(
    id: TouchCustomizableId,
    normX: number,
    normY: number,
    viewportWidth?: number,
    viewportHeight?: number,
  ): TouchControlLayoutItem {
    const layout = cloneOrientationLayout(this.getActiveLayout());
    const fallbackSize = this.getLogicalViewportSize();
    const vw = viewportWidth ?? fallbackSize.width;
    const vh = viewportHeight ?? fallbackSize.height;
    const curItem = layout.items[id];

    const clamped = clampTouchControlTransform({
      id,
      candidate: { ...curItem, x: normX, y: normY },
      orientation: this.orientation,
      viewportWidth: vw,
      viewportHeight: vh,
      siblings: layout.items,
    });
    const mutableItems = { ...layout.items, [id]: clamped };
    this.setActiveLayout({ ...layout, items: mutableItems });
    this.render();
    return clamped;
  }

  setSelectedScale(scale: number): void {
    const layout = cloneOrientationLayout(this.getActiveLayout());
    const cur = layout.items[this.selectedId];
    const { width, height } = this.getLogicalViewportSize();
    const updated = clampTouchControlTransform({
      id: this.selectedId,
      candidate: { ...cur, scale },
      orientation: this.orientation,
      viewportWidth: width,
      viewportHeight: height,
      siblings: layout.items,
    });
    this.setActiveLayout({
      ...layout,
      items: { ...layout.items, [this.selectedId]: updated },
    });
    this.render();
  }

  setSelectedOpacity(opacity: number): void {
    const layout = cloneOrientationLayout(this.getActiveLayout());
    const cur = layout.items[this.selectedId];
    const { width, height } = this.getLogicalViewportSize();
    const updated = clampTouchControlTransform({
      id: this.selectedId,
      candidate: { ...cur, opacity },
      orientation: this.orientation,
      viewportWidth: width,
      viewportHeight: height,
    });
    this.setActiveLayout({
      ...layout,
      items: { ...layout.items, [this.selectedId]: updated },
    });
    this.render();
  }

  setSelectedVisible(visible: boolean): void {
    const desc = TOUCH_DESCRIPTOR_BY_ID.get(this.selectedId);
    if (desc?.requiredVisible && !visible) return;
    const layout = cloneOrientationLayout(this.getActiveLayout());
    const cur = layout.items[this.selectedId];
    this.setActiveLayout({
      ...layout,
      items: { ...layout.items, [this.selectedId]: { ...cur, visible } },
    });
    this.render();
  }

  setSecondaryActionEnabled(actionId: TouchSecondaryActionId, enabled: boolean): void {
    const layout = cloneOrientationLayout(this.getActiveLayout());
    const hidden = new Set(layout.hiddenSecondaryActions);
    if (enabled) hidden.delete(actionId);
    else hidden.add(actionId);
    this.setActiveLayout({
      ...layout,
      hiddenSecondaryActions: [...hidden],
    });
    this.render();
  }

  resetActiveOrientationToDefault(): void {
    this.setActiveLayout(createDefaultOrientationLayout(this.orientation));
    this.render();
  }

  saveAndClose(): TouchLayoutProfile {
    const committed = cloneTouchLayoutProfile(this.draft);
    this.close();
    this.callbacks.onSave(committed);
    return committed;
  }

  cancelAndClose(): void {
    this.close();
    this.callbacks.onCancel?.();
  }

  dispose(): void {
    for (const fn of this.unbinders) fn();
    this.unbinders.length = 0;
    this.itemNodes.clear();
  }

  private getActiveLayout(): TouchOrientationLayout {
    return this.orientation === 'PORTRAIT' ? this.draft.portrait : this.draft.landscape;
  }

  private setActiveLayout(next: TouchOrientationLayout): void {
    this.draft =
      this.orientation === 'PORTRAIT'
        ? { ...this.draft, portrait: next }
        : { ...this.draft, landscape: next };
  }

  private getLogicalViewportSize(): { width: number; height: number } {
    return this.orientation === 'PORTRAIT'
      ? { width: 390, height: 844 }
      : { width: 844, height: 390 };
  }

  private buildStageTokens(): void {
    if (typeof document === 'undefined') return;
    for (const desc of TOUCH_CONTROL_DESCRIPTORS) {
      const node = document.createElement('button');
      node.type = 'button';
      node.className = `touch-editor-token touch-editor-${desc.id.toLowerCase().replace('_', '-')}`;
      node.textContent = desc.shortLabel;
      node.dataset.controlId = desc.id;
      node.setAttribute('aria-label', desc.label);
      this.dom.canvasStage.appendChild(node);
      this.itemNodes.set(desc.id, node);
    }
  }

  private bindEvents(): void {
    const add = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement,
      ev: K,
      fn: (e: HTMLElementEventMap[K]) => void,
    ) => {
      el.addEventListener(ev, fn);
      this.unbinders.push(() => el.removeEventListener(ev, fn));
    };

    for (const btn of this.dom.orientationBtns) {
      add(btn, 'click', () => {
        this.callbacks.onUiClickSound?.();
        const o = btn.dataset.orientation as TouchOrientation | undefined;
        if (o === 'PORTRAIT' || o === 'LANDSCAPE') {
          this.setOrientation(o);
        }
      });
    }

    for (const btn of this.dom.handednessBtns) {
      add(btn, 'click', () => {
        this.callbacks.onUiClickSound?.();
        const h = btn.dataset.handedness as TouchHandedness | undefined;
        if (h === 'RIGHT_HANDED' || h === 'LEFT_HANDED') {
          this.setHandedness(h);
        }
      });
    }

    for (const [id, node] of this.itemNodes.entries()) {
      add(node, 'pointerdown', (e) => {
        if (!this.isOpenFlag) return;
        e.preventDefault();
        e.stopPropagation();
        this.draggingPointerId = e.pointerId;
        this.dragControlId = id;
        this.selectControl(id);
        try {
          node.setPointerCapture?.(e.pointerId);
        } catch {
          // Ignore synthetic events
        }
      });
      add(node, 'pointermove', (e) => {
        if (!this.isOpenFlag || this.draggingPointerId !== e.pointerId || this.dragControlId !== id) {
          return;
        }
        e.preventDefault();
        const rect = this.dom.canvasStage.getBoundingClientRect?.();
        if (!rect || rect.width <= 0 || rect.height <= 0) return;
        const normX = (e.clientX - rect.left) / rect.width;
        const normY = (e.clientY - rect.top) / rect.height;
        this.setControlNormalizedPosition(id, normX, normY, rect.width, rect.height);
      });
      const endDrag = (e: PointerEvent) => {
        if (this.draggingPointerId === e.pointerId) {
          this.draggingPointerId = null;
          this.dragControlId = null;
        }
      };
      add(node, 'pointerup', endDrag);
      add(node, 'pointercancel', endDrag);
      add(node, 'lostpointercapture', endDrag);
    }

    add(this.dom.scaleSlider, 'input', () => {
      const val = Number.parseFloat(this.dom.scaleSlider.value);
      if (Number.isFinite(val)) this.setSelectedScale(val);
    });
    add(this.dom.opacitySlider, 'input', () => {
      const val = Number.parseFloat(this.dom.opacitySlider.value);
      if (Number.isFinite(val)) this.setSelectedOpacity(val);
    });
    add(this.dom.visibleToggle, 'change', () => {
      this.setSelectedVisible(this.dom.visibleToggle.checked);
    });
    add(this.dom.trayHealToggle, 'change', () => {
      this.setSecondaryActionEnabled('HEAL', this.dom.trayHealToggle.checked);
    });
    add(this.dom.trayReloadToggle, 'change', () => {
      this.setSecondaryActionEnabled('RELOAD', this.dom.trayReloadToggle.checked);
    });
    add(this.dom.traySwapToggle, 'change', () => {
      this.setSecondaryActionEnabled('WEAPON_CYCLE', this.dom.traySwapToggle.checked);
    });

    add(this.dom.resetBtn, 'click', () => {
      this.callbacks.onUiClickSound?.();
      this.resetActiveOrientationToDefault();
    });
    add(this.dom.cancelBtn, 'click', () => {
      this.callbacks.onUiClickSound?.();
      this.cancelAndClose();
    });
    add(this.dom.saveBtn, 'click', () => {
      this.callbacks.onUiClickSound?.();
      this.saveAndClose();
    });
  }

  private render(): void {
    this.dom.canvasStage.classList.toggle('is-portrait', this.orientation === 'PORTRAIT');
    this.dom.canvasStage.classList.toggle('is-landscape', this.orientation === 'LANDSCAPE');

    for (const btn of this.dom.orientationBtns) {
      btn.classList.toggle('is-active', btn.dataset.orientation === this.orientation);
    }
    const activeLayout = this.getActiveLayout();
    for (const btn of this.dom.handednessBtns) {
      btn.classList.toggle('is-active', btn.dataset.handedness === activeLayout.handedness);
    }

    const hiddenSecondary = new Set(activeLayout.hiddenSecondaryActions);
    this.dom.trayHealToggle.checked = !hiddenSecondary.has('HEAL');
    this.dom.trayReloadToggle.checked = !hiddenSecondary.has('RELOAD');
    this.dom.traySwapToggle.checked = !hiddenSecondary.has('WEAPON_CYCLE');

    this.renderSelectionControls();
    this.renderStagePositions();
  }

  private renderSelectionControls(): void {
    const layout = this.getActiveLayout();
    const item = layout.items[this.selectedId];
    const desc = TOUCH_DESCRIPTOR_BY_ID.get(this.selectedId);
    const hiddenNames = layout.hiddenSecondaryActions.map((s) => SECONDARY_LABELS[s]);
    this.dom.selectedLabel.textContent =
      this.selectedId === 'SECONDARY_TRAY' && hiddenNames.length > 0
        ? `${desc?.label ?? this.selectedId} (Hidden: ${hiddenNames.join(', ')})`
        : (desc?.label ?? this.selectedId);
    this.dom.scaleSlider.value = String(item.scale);
    this.dom.scaleValue.textContent = `${Math.round(item.scale * 100)}%`;
    this.dom.opacitySlider.value = String(item.opacity);
    this.dom.opacityValue.textContent = `${Math.round(item.opacity * 100)}%`;
    this.dom.visibleToggle.checked = item.visible;
    this.dom.visibleToggle.disabled = Boolean(desc?.requiredVisible);
  }

  private renderStagePositions(): void {
    const layout = this.getActiveLayout();
    const stageRect = this.dom.canvasStage.getBoundingClientRect?.();
    const refW = stageRect && stageRect.width > 0 ? stageRect.width : this.getLogicalViewportSize().width;
    const scaleFactor = refW / this.getLogicalViewportSize().width;

    for (const desc of TOUCH_CONTROL_DESCRIPTORS) {
      const node = this.itemNodes.get(desc.id);
      if (!node || !node.style) continue;
      const item = layout.items[desc.id];
      const eff = getEffectiveControlSizePx(desc.id, item.scale);
      const previewW = Math.max(30, Math.round(eff.widthPx * scaleFactor));
      const previewH = Math.max(26, Math.round(eff.heightPx * scaleFactor));

      node.style.left = `${(item.x * 100).toFixed(2)}%`;
      node.style.top = `${(item.y * 100).toFixed(2)}%`;
      node.style.width = `${previewW}px`;
      node.style.height = `${previewH}px`;
      node.style.opacity = item.visible ? String(item.opacity) : '0.22';
      node.classList.toggle('is-selected', desc.id === this.selectedId);
      node.classList.toggle('is-hidden-control', !item.visible);
    }
  }
}
