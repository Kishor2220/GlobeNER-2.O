import {useQuery} from '@tanstack/react-query';
import axios from 'axios';

export function Settings() {
  const {data,error} = useQuery({queryKey:['health'],queryFn:async()=>(await axios.get('/health')).data,refetchInterval:5000});
  return <section className="space-y-5">
    <h1 className="text-3xl font-bold">System status</h1>
    <p role="status">{error?'Server unavailable':data?.status || 'Checking services…'}</p>
    {Object.entries(data?.services || {}).map(([key,value])=><div className="flex justify-between p-4 bg-zinc-900 rounded-lg" key={key}><span className="capitalize">{key}</span><strong>{String(value)}</strong></div>)}
    <p>Model: Xenova/bert-base-NER. If loading fails, run <code>npm run download:model</code> and restart the server.</p>
    <p>Analysis history stays in local SQLite after logout. The confidence slider in Text Analysis applies to model predictions only.</p>
  </section>;
}
