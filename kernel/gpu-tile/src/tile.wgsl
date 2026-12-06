@group(0) @binding(0) var<storage, read> params: array<u32>;
@group(0) @binding(1) var<storage, read> input_a: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> input_b: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> output_pixels: array<vec4<f32>>;
fn color_at(i: u32) -> vec4<f32> {
    return vec4<f32>(bitcast<f32>(params[i]), bitcast<f32>(params[i+1u]), bitcast<f32>(params[i+2u]), bitcast<f32>(params[i+3u]));
}
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
    let w = params[1]; let h = params[2];
    if (id.x >= w || id.y >= h) { return; }
    let i = id.y*w+id.x;
    let x = id.x+params[3]; let y = id.y+params[4];
    let a = color_at(12u); let b = color_at(16u);
    let size = params[7];
    var p = a;
    switch params[0] {
        case 1u: {
            var t = f32(x)/f32(max(1u,params[5]-1u));
            if (params[8] != 0u) { t = f32(y)/f32(max(1u,params[6]-1u)); }
            p = a+(b-a)*t;
        }
        case 2u: { if ((x/size+y/size)%2u != 0u) { p = b; } }
        case 3u: {
            let ix = params[9]; let iy = params[10]; let iw = params[11];
            let ih = arrayLength(&input_a)/iw;
            let left = max(i32(ix),i32(x)-i32(size)); let top = max(i32(iy),i32(y)-i32(size));
            let right = min(ix+iw,x+size+1u); let bottom = min(iy+ih,y+size+1u);
            var sum = vec4<f32>(0.0); var correction = vec4<f32>(0.0); var n = 0u;
            for (var yy = u32(top); yy < bottom; yy++) {
                for (var xx = u32(left); xx < right; xx++) {
                    let v = input_a[(yy-iy)*iw+xx-ix]-correction;
                    let s = sum+v; correction = (s-sum)-v; sum = s; n++;
                }
            }
            p = sum/f32(n);
        }
        case 4u: { let fg = input_b[i]; p = fg+input_a[i]*(1.0-fg.a); }
        default: {}
    }
    let alpha = clamp(p.a,0.0,1.0);
    output_pixels[i] = vec4<f32>(clamp(p.rgb,vec3<f32>(0.0),vec3<f32>(alpha)),alpha);
}
