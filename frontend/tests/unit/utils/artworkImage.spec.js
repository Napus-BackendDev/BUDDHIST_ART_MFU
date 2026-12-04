import { readArtworkImage, normalizeArtworkImages, publicArtworkImages, buildArtworkUploadFormData } from '@/utils/artworkImage'

const NativeReader=global.FileReader, NativeImage=global.Image
let decodingFails,readingFails,reads
beforeEach(()=>{
 decodingFails=false;readingFails=false;reads=0
 global.FileReader=class { readAsDataURL(){reads++;if(readingFails){this.onerror();return}this.result='data:image/png;base64,QA';this.onload()} }
 global.Image=class { constructor(){this.naturalWidth=900;this.naturalHeight=700} set src(value){if(decodingFails)this.onerror();else this.onload()} }
})
afterEach(()=>{global.FileReader=NativeReader;global.Image=NativeImage})
test.each([['image/svg+xml',20],['image/gif',20],['image/png',10*1024*1024+1]])('rejects %s/%s bytes before reading',(type,size)=>{
 const file=new File([new Uint8Array(size)],'qa-image',{type})
 return expect(readArtworkImage(file,'en')).rejects.toThrow().then(()=>expect(reads).toBe(0))
})
test('accepts a decodable PNG at the 10MB boundary and JFIF/WEBP images without conversion',async()=>{
 expect(await readArtworkImage(new File([new Uint8Array(10*1024*1024)],'qa.png',{type:'image/png'}),'en')).toBe('data:image/png;base64,QA')
 expect(await readArtworkImage(new File([new Uint8Array(1024)],'qa.jfif',{type:'image/jfif'}),'en')).toBe('data:image/png;base64,QA')
 expect(await readArtworkImage(new File([new Uint8Array(1024)],'qa.webp',{type:'image/webp'}),'en')).toBe('data:image/png;base64,QA')
})
test.each(['en','th'])('reports damaged images in %s',async locale=>{
 decodingFails=true
 await expect(readArtworkImage(new File(['broken'],'qa.png',{type:'image/png'}),locale)).rejects.toThrow(locale==='en'?'Unable to read':'ไม่สามารถอ่าน')
})
test('reports file reader failures',async()=>{
 readingFails=true
 await expect(readArtworkImage(new File(['broken'],'qa.png',{type:'image/png'}),'en')).rejects.toThrow('Unable to read')
})
test('normalizes multi-image arrays and caps public display to 3 angles',()=>{
 const work = { image: 'https://cdn.example/1.jpg', images: ['https://cdn.example/1.jpg', 'https://cdn.example/2.jpg', 'https://cdn.example/3.jpg', 'https://cdn.example/4.jpg'] }
 expect(normalizeArtworkImages(work)).toHaveLength(4)
 expect(publicArtworkImages(work)).toEqual(['https://cdn.example/1.jpg', 'https://cdn.example/2.jpg', 'https://cdn.example/3.jpg'])
 expect(publicArtworkImages({ image: 'https://cdn.example/only.jpg' })).toEqual(['https://cdn.example/only.jpg'])
})
test('buildArtworkUploadFormData emits imageOrder preserving newly promoted #1 cover before kept images',()=>{
 const newCover = new File(['img'], 'cover.jfif', { type: 'image/jpeg' })
 const { formData, hasFiles, existingUrls, imageOrder } = buildArtworkUploadFormData(
  'art-1',
  [{ file: newCover, url: '' }, { file: null, url: 'https://cdn.example/old.jpg' }],
  true
 )
 expect(hasFiles).toBe(true)
 expect(existingUrls).toEqual(['https://cdn.example/old.jpg'])
 expect(imageOrder).toEqual(['f:0', 'e:0'])
 expect(JSON.parse(formData.get('imageOrder'))).toEqual(['f:0', 'e:0'])
})
