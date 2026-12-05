import './model-viewer.min.js';

// The original 2:3 costume frame is the camera gate for the dialogue meshes.
// Keeping the image until the first rendered frame also covers WebGL failure.
class JietingPortrait extends HTMLElement {
  connectedCallback() {
    if (this.querySelector('model-viewer')) return;
    const model = document.createElement('model-viewer');
    const attributes = {
      src: new URL('../dialogue/' + encodeURIComponent(this.dataset.model) + '.glb',import.meta.url).href,
      'camera-target': '0m 0.5m 0m',
      'camera-orbit': (this.classList.contains('is-listening') ? '-3' : '2') + 'deg 90deg 7.150333m',
      'field-of-view': '8deg',
      'min-field-of-view': '8deg',
      'max-field-of-view': '8deg',
      'min-camera-orbit': 'auto auto 7.150333m',
      'max-camera-orbit': 'auto auto 7.150333m',
      'interaction-prompt': 'none',
      'aria-hidden': 'true',
      'tabindex': '-1',
    };
    for (const [key,value] of Object.entries(attributes)) model.setAttribute(key,value);
    model.addEventListener('load', () => {
      this.classList.remove('mesh-failed');
      this.classList.add('mesh-ready');
    });
    model.addEventListener('error', () => {
      this.classList.remove('mesh-ready');
      this.classList.add('mesh-failed');
    });
    this.append(model);
  }
}
customElements.define('jieting-portrait', JietingPortrait);

// Keep the existing camp image's layout, masks and close/advance hit targets.
customElements.define('camp-portrait', class extends JietingPortrait {
  connectedCallback() {
    super.connectedCallback();
    const image=this.querySelector('img'), model=this.querySelector('model-viewer');
    const fit=()=>{
      if (!image.naturalWidth || !image.offsetWidth || !image.offsetHeight) return;
      const style=getComputedStyle(image);
      const scale=(style.objectFit==='cover'?Math.max:Math.min)(
        image.offsetWidth/image.naturalWidth,image.offsetHeight/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      const anchor=style.objectPosition.split(' ')[1];
      const y=anchor==='bottom'?1:anchor==='top'?0:parseFloat(anchor)/100;
      Object.assign(model.style,{position:'absolute',width:w+'px',height:h+'px',
        left:(image.offsetLeft+(image.offsetWidth-w)/2)+'px',
        top:(image.offsetTop+(image.offsetHeight-h)*(Number.isFinite(y)?y:.5))+'px',
        zIndex:style.zIndex, filter:style.filter,maskImage:style.maskImage});
    };
    this.observer=new ResizeObserver(fit);
    this.observer.observe(image);
    if (!image.complete) image.addEventListener('load',fit,{once:true});
    fit();
  }
  disconnectedCallback() { this.observer?.disconnect(); }
});
