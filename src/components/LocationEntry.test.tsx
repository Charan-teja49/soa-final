import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect,it,vi} from 'vitest';
import LocationEntry from './LocationEntry';

it('accepts an unlisted town and normalizes surrounding spaces',async()=>{
  const host=document.createElement('div');
  document.body.append(host);
  const root=createRoot(host);
  const choose=vi.fn();
  try{
    await act(async()=>root.render(<LocationEntry current="Delhi" places={['Delhi']} onChoose={choose}/>));
    const input=host.querySelector('input')!;
    await act(async()=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'  Port   Blair ');
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await act(async()=>{host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))});
    expect(choose).toHaveBeenCalledWith('Port Blair');
  }finally{await act(async()=>root.unmount());host.remove()}
});
