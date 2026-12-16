import React from 'react'
import Nav from '../../Components/NavBar/navbar'
import Card from '../../Components/Cards/Cards'
import Links from '../../Components/links/Links'
import Advantage from '../../Components/Advantage/advantage'
import './about.css'
import web from './image/rocketman.svg'
import { Link } from 'react-router-dom'

function FirstPage({ user }) {
  return (
    <div id="home">
      <Nav user={user} />
      <section id="header" className="d-flex align-items-center">
        <div className="container-fluid nav_bg">
          <div className='row'>
            <div className='col-10 mx-auto'>
              <div className="row">
                <div className='col-md-6 pt-5 pt-lg-0 order-2 order-lg-1 d-flex justify-content center flex-column'>
                  <h1 className='mt-5 tagline'>Practice together. Interview with confidence. <strong className="brand-name">ApnaPlatform</strong></h1>
                  <h5 className='my-3'>Meet peers from your engineering stream for mock interviews and group discussions. Create a room, share an invite, and start a live conversation.</h5>
                  <div className="my-3">
                    <Link to={user ? '/joinroom' : '/signup'} className="btn-get-started">Get Started</Link>
                  </div>
                </div>
                <div className="col-lg-6 order-1 order-lg-2 header-img my-5">
                  <img src={web} className="img-fluid animated" alt="homeimg" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Card />
      <Advantage />
      <Links />
    </div>

  )
}

export default  FirstPage
