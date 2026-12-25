// A flat picture lit as if it had depth. The height map and the colours are ordinary canvases.
export class Relief {
  constructor(frag, names) {
    this.c = document.createElement('canvas'); const gl = (this.gl = this.c.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }));
    if (!gl) throw new Error('This look needs a browser with WebGL.');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = (this.p = gl.createProgram());
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;in vec2 uv;out vec4 o;\n' + NOISE + frag));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
    this.tex = {}; names.forEach((n, i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); this.tex[n] = i; gl.uniform1i(gl.getUniformLocation(p, n), i); });
    this.u = {};
  }
  size(w, h) { this.c.width = Math.round(w); this.c.height = Math.round(h); this.gl.viewport(0, 0, this.c.width, this.c.height); }
  put(n, canvas) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + this.tex[n]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); }
  set(n, ...v) { const l = (this.u[n] ??= this.gl.getUniformLocation(this.p, n)); this.gl['uniform' + v.length + 'f'](l, ...v); }
  draw() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  end() { const x = this.gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); }
}
const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
